import { reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import { useApi } from './useApi';
import { useToast } from './useToast';

interface StatsImportState {
    open: boolean;
    paths: string[];
    opened: number;
    imported: boolean;
}

const state = reactive<StatsImportState>({ open: false, paths: [], opened: 0, imported: false });

export function useStatsImport() {
    const api = useApi();
    const toast = useToast();
    const { t } = useI18n();

    function preview(paths: readonly string[]): void {
        if (paths.length === 0) {
            return;
        }
        state.paths = [...paths];
        state.opened += 1;
        state.open = true;
    }

    async function choose(): Promise<void> {
        try {
            const picked = await api.act('choose-paths', { purpose: 'stats-files' });
            if (!picked.canceled) {
                preview(picked.paths);
            }
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    return {
        state,
        preview,
        choose,
        close: (): void => {
            state.open = false;
        },
        imported: (): void => {
            state.imported = true;
        },
        landed: (): void => {
            state.imported = false;
        },
    };
}
