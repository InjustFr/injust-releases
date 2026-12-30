import { useI18n } from 'vue-i18n';
import type { PublishingSettingsView } from '../../../contract/views';
import { useApi } from './useApi';
import { useToast } from './useToast';

export function useConfigurePublishing() {
    const api = useApi();
    const toast = useToast();
    const { t } = useI18n();

    return async function save(next: PublishingSettingsView): Promise<void> {
        try {
            await api.change('configure-publishing', { ...next, platforms: [...next.platforms] });
            toast.success(t('settings.publishing.saved'));
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    };
}
