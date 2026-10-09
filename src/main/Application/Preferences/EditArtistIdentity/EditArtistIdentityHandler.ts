import type { SettingsView } from '../../../../contract/views';
import { ArtistIdentity } from '../../../Domain/Preferences/ArtistIdentity';
import type { PreferencesRepository } from '../../../Domain/Preferences/PreferencesRepository';
import type { Transaction } from '../../Transaction';
import type { ShowSettingsHandler } from '../ShowSettings/ShowSettingsHandler';
import type { EditArtistIdentity } from './EditArtistIdentity';

export class EditArtistIdentityHandler {
    constructor(
        private readonly preferences: PreferencesRepository,
        private readonly transaction: Transaction,
        private readonly show: ShowSettingsHandler,
    ) {}

    handle(command: EditArtistIdentity): SettingsView {
        this.transaction.run(() => {
            const preferences = this.preferences.get();
            preferences.nameArtist(ArtistIdentity.of(command.artistName, command.labelName));
            this.preferences.save(preferences);
        });
        return this.show.handle();
    }
}
