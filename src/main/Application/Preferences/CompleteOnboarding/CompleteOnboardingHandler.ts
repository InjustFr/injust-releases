import type { SessionView } from '../../../../contract/views';
import type { PreferencesRepository } from '../../../Domain/Preferences/PreferencesRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ShowSessionHandler } from '../ShowSession/ShowSessionHandler';

export class CompleteOnboardingHandler {
    constructor(
        private readonly preferences: PreferencesRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly session: ShowSessionHandler,
    ) {}

    handle(): SessionView {
        this.transaction.run(() => {
            const preferences = this.preferences.get();
            preferences.completeOnboarding(this.today.now());
            this.preferences.save(preferences);
        });
        return this.session.handle();
    }
}
