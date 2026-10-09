import type { SettingsView } from '../../../../contract/views';
import { newId } from '../../../Domain/Shared/Id';
import { TaskFeedUnwritable } from '../../../Domain/Tasks/Exception/TaskFeedUnwritable';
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

    handle(command: ConfigureTaskSharing): SettingsView {
        if (command.enabled) {
            this.switchOn();
        } else {
            this.switchOff();
        }
        return this.show.handle();
    }

    private switchOn(): void {
        this.transaction.run(() => {
            const sharing = this.sharing.find() ?? TaskSharing.create(newId<'Instance'>());
            sharing.enable();
            this.sharing.save(sharing);
        });
        const attempt = this.publish.attempt();
        if (attempt?.error !== null) {
            this.transaction.run(() => {
                const sharing = this.sharing.find();
                if (sharing !== null) {
                    sharing.pause();
                    this.sharing.save(sharing);
                }
            });
            throw new TaskFeedUnwritable();
        }
    }

    private switchOff(): void {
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
            this.publish.attempt();
        }
    }
}
