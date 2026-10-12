import type { SettingsView } from '../../../../contract/views';
import { newId } from '../../../Domain/Shared/Id';
import { MossyDewUrl } from '../../../Domain/Tasks/MossyDewUrl';
import { TaskSharing } from '../../../Domain/Tasks/TaskSharing';
import type { TaskSharingRepository } from '../../../Domain/Tasks/TaskSharingRepository';
import type { ShowSettingsHandler } from '../../Preferences/ShowSettings/ShowSettingsHandler';
import type { Transaction } from '../../Transaction';
import type { PublishTaskFeedHandler } from '../PublishTaskFeed/PublishTaskFeedHandler';
import type { ConfigureTaskSharing } from './ConfigureTaskSharing';

export class ConfigureTaskSharingHandler {
    constructor(
        private readonly sharing: TaskSharingRepository,
        private readonly publish: PublishTaskFeedHandler,
        private readonly transaction: Transaction,
        private readonly show: ShowSettingsHandler,
    ) {}

    async handle(command: ConfigureTaskSharing): Promise<SettingsView> {
        const url = command.url === null ? null : MossyDewUrl.of(command.url);
        const current = this.sharing.find();
        const target = command.target ?? current?.target() ?? null;
        const moving = command.enabled && current !== null && (target !== current.target() || url !== null || command.sealedToken !== null);
        if (command.enabled && target !== null) {
            (current ?? TaskSharing.create(newId<'Instance'>())).retarget(target, url, command.sealedToken);
        }
        if (!command.enabled || moving) {
            await this.switchOff();
        }
        if (command.enabled) {
            await this.switchOn(command, target, url);
        }
        return this.show.handle();
    }

    private async switchOn(command: ConfigureTaskSharing, target: ConfigureTaskSharing['target'], url: MossyDewUrl | null): Promise<void> {
        this.transaction.run(() => {
            const sharing = this.sharing.find() ?? TaskSharing.create(newId<'Instance'>());
            if (target !== null) {
                sharing.retarget(target, url, command.sealedToken);
            }
            sharing.enable();
            this.sharing.save(sharing);
        });
        const attempt = await this.publish.attempt();
        if (attempt !== null && attempt.error !== null) {
            this.transaction.run(() => {
                const sharing = this.sharing.find();
                if (sharing !== null) {
                    sharing.pause();
                    this.sharing.save(sharing);
                }
            });
            throw attempt.error;
        }
    }

    private async switchOff(): Promise<void> {
        const changed = this.transaction.run(() => {
            const sharing = this.sharing.find();
            if (sharing?.isEnabled() !== true) {
                return false;
            }
            sharing.pause();
            this.sharing.save(sharing);
            return true;
        });
        if (changed) {
            await this.publish.attempt();
        }
    }
}
