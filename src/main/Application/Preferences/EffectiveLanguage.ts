import { isLanguage, Language } from '../../Domain/Preferences/Language';

export const EffectiveLanguage = {
    of(setting: Language | null, preferred: readonly string[]): Language {
        if (setting !== null) {
            return setting;
        }
        for (const tag of preferred) {
            const primary = tag.split(/[-_]/u)[0]?.toLowerCase() ?? '';
            if (isLanguage(primary)) {
                return primary;
            }
        }
        return Language.En;
    },
};
