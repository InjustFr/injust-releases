import type { BootNoticeView, SessionView } from '../../../../contract/views';
import type { PreferencesRepository } from '../../Domain/PreferencesRepository';
import type { SystemLanguages } from '../../../Shared/Application/SystemLanguages';
import { EffectiveLanguage } from '../EffectiveLanguage';

export class ShowSessionHandler {
    constructor(
        private readonly preferences: PreferencesRepository,
        private readonly systemLanguages: SystemLanguages,
        private readonly appVersion: string,
        private readonly bootNotice: () => BootNoticeView | null,
    ) {}

    handle(): SessionView {
        const preferences = this.preferences.get();
        return {
            language: EffectiveLanguage.of(preferences.language(), this.systemLanguages()),
            languageSetting: preferences.language(),
            appearance: preferences.appearance(),
            onboarded: preferences.isOnboarded(),
            appVersion: this.appVersion,
            bootNotice: this.bootNotice(),
        };
    }
}
