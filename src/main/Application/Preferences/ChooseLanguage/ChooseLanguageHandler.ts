import type { SessionView } from '../../../../contract/views';
import type { Language } from '../../../Domain/Preferences/Language';
import type { PreferencesRepository } from '../../../Domain/Preferences/PreferencesRepository';
import type { Transaction } from '../../Transaction';
import type { ShowSessionHandler } from '../ShowSession/ShowSessionHandler';

export class ChooseLanguageHandler {
    constructor(
        private readonly preferences: PreferencesRepository,
        private readonly transaction: Transaction,
        private readonly session: ShowSessionHandler,
    ) {}

    handle(language: Language | null): SessionView {
        this.transaction.run(() => {
            const preferences = this.preferences.get();
            preferences.speak(language);
            this.preferences.save(preferences);
        });
        return this.session.handle();
    }
}
