import { useI18n } from 'vue-i18n';
import type { Licence } from '../../../contract/channels';
import { useApi } from './useApi';
import { useToast } from './useToast';

export function useLicences() {
    const api = useApi();
    const toast = useToast();
    const { t } = useI18n();

    const report = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    return {
        openLicence: (url: string): void => {
            api.act('open-external', { url }).catch(report);
        },
        openBundled: (which: Licence): void => {
            api.act('open-licences', { which }).catch(report);
        },
    };
}
