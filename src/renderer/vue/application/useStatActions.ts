import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { StatMatchTarget } from '../../../contract/channels';
import type { StatImportView, StatRowView, SongsView, StatsView } from '../../../contract/views';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useSubmit } from './useSubmit';
import { useToast } from './useToast';

export function useStatsViews() {
    const api = useApi();
    const { fail } = useSubmit();
    const view = ref<StatsView | null>(null);
    const songs = ref<SongsView | null>(null);

    void api.load('show-stats', {}, view, fail).catch(() => undefined);
    void api.load('list-songs', {}, songs).catch(() => undefined);

    return { view, songs };
}

export function useStatActions() {
    const api = useApi();
    const toast = useToast();
    const confirm = useConfirm();
    const { t } = useI18n();

    const fail = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    const undoUnmatch = (row: StatRowView) => ({
        label: t('common.undo'),
        run: async () => {
            try {
                await api.change('unmatch-stat-row', { rowId: row.id });
                toast.success(t('stats.toast.unmatched'));
            } catch (error) {
                fail(error);
            }
        },
    });

    async function match(row: StatRowView, to: StatMatchTarget, target: string): Promise<boolean> {
        try {
            await api.change('match-stat-row', { rowId: row.id, to });
            toast.success(to.type === 'ignore' ? t('stats.toast.ignored') : t('stats.toast.matched', { target }), undoUnmatch(row));
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    async function ignore(row: StatRowView): Promise<void> {
        await match(row, { type: 'ignore' }, '');
    }

    async function rematch(): Promise<void> {
        try {
            const view = await api.change('rematch-stat-rows', {});
            toast.success(t('stats.toast.rematched', { n: view.unmatchedCount }, view.unmatchedCount));
        } catch (error) {
            fail(error);
        }
    }

    async function remove(entry: StatImportView): Promise<void> {
        const confirmed = await confirm.ask({
            title: t('stats.confirm.remove.title'),
            body:
                entry.format === 'ig_fetched' || entry.format === 'yt_fetched'
                    ? t('stats.confirm.remove.fetched', {
                          platform: t(`stats.source.${entry.format === 'yt_fetched' ? 'youtube_shorts' : 'instagram'}`),
                      })
                    : t('stats.confirm.remove.body', { n: entry.rows }),
            action: t('stats.confirm.remove.confirm'),
            danger: true,
        });
        if (!confirmed) {
            return;
        }
        try {
            await api.change('delete-stat-import', { importIds: [entry.id] });
            toast.success(t('stats.toast.removed'));
        } catch (error) {
            fail(error);
        }
    }

    return { match, ignore, rematch, remove, fail };
}
