import type { SessionView } from '../../../../contract/views';
import type { Appearance } from '../../Domain/Appearance';
import type { PreferencesRepository } from '../../Domain/PreferencesRepository';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowSessionHandler } from '../ShowSession/ShowSessionHandler';

export class ChooseAppearanceHandler {
    constructor(
        private readonly preferences: PreferencesRepository,
        private readonly transaction: Transaction,
        private readonly session: ShowSessionHandler,
    ) {}

    handle(appearance: Appearance): SessionView {
        this.transaction.run(() => {
            const preferences = this.preferences.get();
            preferences.wear(appearance);
            this.preferences.save(preferences);
        });
        return this.session.handle();
    }
}
