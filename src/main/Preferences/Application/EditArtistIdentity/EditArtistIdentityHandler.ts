import { ArtistIdentity } from '../../Domain/ArtistIdentity';
import type { PreferencesRepository } from '../../Domain/PreferencesRepository';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { EditArtistIdentity } from './EditArtistIdentity';

export class EditArtistIdentityHandler {
    constructor(
        private readonly preferences: PreferencesRepository,
        private readonly transaction: Transaction,
    ) {}

    handle(command: EditArtistIdentity): void {
        this.transaction.run(() => {
            const preferences = this.preferences.get();
            preferences.nameArtist(ArtistIdentity.of(command.artistName, command.labelName));
            this.preferences.save(preferences);
        });
    }
}
