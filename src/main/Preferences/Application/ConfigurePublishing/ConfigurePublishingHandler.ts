import type { SettingsView } from '../../../../contract/views';
import { PostPlatforms } from '../../Domain/PostPlatforms';
import type { PreferencesRepository } from '../../Domain/PreferencesRepository';
import { PublishingSettings } from '../../Domain/PublishingSettings';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowSettingsHandler } from '../../../Overview/Application/ShowSettings/ShowSettingsHandler';
import type { ConfigurePublishing } from './ConfigurePublishing';

export class ConfigurePublishingHandler {
    constructor(
        private readonly preferences: PreferencesRepository,
        private readonly transaction: Transaction,
        private readonly show: ShowSettingsHandler,
        private readonly today: Today,
    ) {}

    handle(command: ConfigurePublishing): SettingsView {
        this.transaction.run(() => {
            const preferences = this.preferences.get();
            preferences.publishWith(
                PublishingSettings.of(
                    command.everyDays,
                    command.dayBefore,
                    command.releaseDay,
                    command.dayAfter,
                    PostPlatforms.of(command.platforms),
                    command.shootBatch,
                ),
                this.today.date(),
            );
            this.preferences.save(preferences);
        });
        return this.show.handle();
    }
}
