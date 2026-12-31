import { computed, reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import type { StatsImportPreviewFileView, StatsImportPreviewView } from '../../../contract/views';
import { fileKey, importRequests, initialChoices, missingSong, type ImportChoice } from '../domain/stats/importDialog';
import { useApi } from './useApi';
import { useDayFormat } from './useDayFormat';
import { useToast } from './useToast';

interface StatsImportState {
    open: boolean;
    paths: string[];
    opened: number;
    imported: boolean;
    phase: 'reading' | 'preview' | 'failed' | 'importing';
    preview: StatsImportPreviewView | null;
    choices: Map<string, ImportChoice>;
    failure: string | null;
}

const state = reactive<StatsImportState>({
    open: false,
    paths: [],
    opened: 0,
    imported: false,
    phase: 'reading',
    preview: null,
    choices: new Map(),
    failure: null,
});

export function useStatsImport() {
    const api = useApi();
    const toast = useToast();
    const { t } = useI18n();
    const route = useRoute();
    const router = useRouter();
    const format = useDayFormat();

    const files = computed(() => state.preview?.files ?? []);
    const requests = computed(() => importRequests(files.value, state.choices));
    const canImport = computed(() => state.phase === 'preview' && requests.value.length > 0 && !missingSong(files.value, state.choices));
    const close = (): void => {
        state.open = false;
    };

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

    async function read(): Promise<void> {
        const mine = state.opened;
        state.phase = 'reading';
        state.preview = null;
        state.failure = null;
        try {
            const found = await api.get('preview-stats-import', { paths: state.paths });
            if (mine !== state.opened) {
                return;
            }
            state.preview = found;
            state.choices = initialChoices(found.files);
            state.phase = 'preview';
        } catch (error) {
            if (mine === state.opened) {
                state.failure = error instanceof Error && error.message !== '' ? error.message : t('common.unexpected');
                state.phase = 'failed';
            }
        }
    }

    function update(file: StatsImportPreviewFileView, change: Partial<ImportChoice>): void {
        const known = state.choices.get(fileKey(file));
        if (known !== undefined) {
            state.choices.set(fileKey(file), { ...known, ...change });
        }
    }

    async function undo(importIds: string[]): Promise<void> {
        try {
            await api.change('delete-stat-import', { importIds });
            toast.success(t('stats.toast.removed'));
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    async function submit(): Promise<void> {
        if (!canImport.value) {
            return;
        }
        const mine = state.opened;
        state.phase = 'importing';
        try {
            const report = await api.change('import-stats', { files: requests.value });
            const late = mine !== state.opened;
            if (!late) {
                close();
            }
            toast.success(
                t('stats.toast.imported', {
                    files: format.value.number(report.files),
                    rows: format.value.number(report.rows),
                    unmatched: format.value.number(report.unmatched),
                }),
                report.importIds.length === 0 ? null : { label: t('common.undo'), run: () => undo(report.importIds) },
            );
            if (late) {
                return;
            }
            if (route.path !== '/publishing' || route.query['tab'] !== 'stats') {
                await router.push({ path: '/publishing', query: { tab: 'stats' } });
            }
            state.imported = true;
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
            if (mine === state.opened) {
                state.phase = 'preview';
            }
        }
    }

    return {
        state,
        files,
        requests,
        canImport,
        preview,
        choose,
        read,
        update,
        submit,
        close,
        landed: (): void => {
            state.imported = false;
        },
    };
}
