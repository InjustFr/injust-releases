import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { RequestOf } from '../../../contract/channels';
import { useApi } from './useApi';
import { useToast } from './useToast';

export function useTaskSharing() {
    const api = useApi();
    const toast = useToast();
    const { t } = useI18n();
    const saving = ref(false);

    const report = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    async function configure(change: RequestOf<'configure-task-sharing'>): Promise<boolean> {
        try {
            await api.change('configure-task-sharing', change);
            return true;
        } catch (error) {
            report(error);
            return false;
        }
    }

    async function savePlugin(): Promise<void> {
        if (saving.value) {
            return;
        }
        saving.value = true;
        try {
            const result = await api.act('save-sp-plugin', {});
            if (!result.canceled) {
                toast.success(t('taskSharing.saved', { file: result.file.slice(result.file.lastIndexOf('/') + 1) }));
            }
        } catch (error) {
            report(error);
        } finally {
            saving.value = false;
        }
    }

    return { saving, configure, savePlugin };
}
