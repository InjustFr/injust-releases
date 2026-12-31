import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Appearance, Language, SettingsView } from '../../../contract/views';
import { rememberLanguageChange } from '../domain/settings/languageNotice';
import { useApi } from './useApi';
import { useLibraryView } from './useLibraryRoots';
import { rememberSession } from './useSession';
import { useToast } from './useToast';

export function useSettingsViews() {
    const api = useApi();
    const toast = useToast();
    const { t } = useI18n();

    const report = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    const settings = ref<SettingsView | null>(null);
    void api.load('show-settings', {}, settings, report).catch(report);
    const library = useLibraryView();

    async function chooseLanguage(value: Language | null): Promise<void> {
        try {
            await api.change('choose-language', { language: value });
            rememberLanguageChange();
            window.location.reload();
        } catch (error) {
            report(error);
        }
    }

    async function chooseAppearance(value: Appearance): Promise<void> {
        try {
            rememberSession(await api.change('choose-appearance', { appearance: value }));
        } catch (error) {
            report(error);
        }
    }

    return { settings, library, chooseLanguage, chooseAppearance };
}
