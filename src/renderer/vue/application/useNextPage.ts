import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { AgendaItemView, NextView, ReleasesView, SongsView, WorkStatus } from '../../../contract/views';
import { deadlinesOnly, itemKey } from '../domain/agenda/rows';
import { tickedEntry, withTicked, type TickedItem } from '../domain/agenda/ticked';
import { undoPostChange } from '../domain/publishing/undo';
import { useApi } from './useApi';
import { useToast } from './useToast';

type Bucket = 'overdue' | 'thisWeek' | 'nextWeek' | 'later';

export function useNextPage() {
    const api = useApi();
    const toast = useToast();
    const { t } = useI18n();

    const loaded = ref<NextView | null>(null);
    const view = computed(() => (loaded.value === null ? null : deadlinesOnly(loaded.value)));
    const songs = ref<SongsView | null>(null);
    const releases = ref<ReleasesView | null>(null);
    const ticked = reactive(new Map<string, TickedItem & { bucket: Bucket; previous: WorkStatus }>());

    const report = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    void api.load('show-next', {}, loaded, report).catch(() => undefined);
    void api.load('list-songs', {}, songs).catch(() => undefined);
    void api.load('list-releases', {}, releases).catch(() => undefined);

    const tickedKeys = computed<ReadonlySet<string>>(() => new Set(ticked.keys()));

    const sourceOf = (bucket: Bucket): AgendaItemView[] =>
        bucket === 'thisWeek' || bucket === 'nextWeek' ? (loaded.value?.[bucket] ?? []) : (view.value?.[bucket] ?? []);

    const listOf = (bucket: Bucket): AgendaItemView[] => {
        const current = sourceOf(bucket);
        return withTicked(
            current,
            [...ticked.values()].filter((entry) => entry.bucket === bucket),
        );
    };

    const lists = computed<Record<Bucket, AgendaItemView[]>>(() => ({
        overdue: listOf('overdue'),
        thisWeek: listOf('thisWeek'),
        nextWeek: listOf('nextWeek'),
        later: listOf('later'),
    }));

    function bucketOf(item: AgendaItemView): Bucket | null {
        const key = itemKey(item);
        for (const bucket of ['overdue', 'thisWeek', 'nextWeek', 'later'] as const) {
            if (lists.value[bucket].some((candidate) => itemKey(candidate) === key)) {
                return bucket;
            }
        }
        return null;
    }

    const statusOf = (item: AgendaItemView): WorkStatus =>
        item.kind === 'step' ? item.status : item.kind === 'post' ? item.post.status : item.stageStatus;

    async function setStatus(item: AgendaItemView, status: WorkStatus): Promise<void> {
        if (item.kind === 'post') {
            await api.change('set-post-status', { key: item.post.key, status });
        } else if (item.kind === 'step') {
            await api.change('set-step-status', { stepId: item.id, status });
        } else {
            await api.change('set-stage-status', { stageId: item.id, status });
        }
    }

    async function untick(item: AgendaItemView): Promise<void> {
        const entry = ticked.get(itemKey(item));
        if (entry === undefined) {
            return;
        }
        try {
            if (item.kind === 'post') {
                const command = undoPostChange(item.post);
                await api.change(command.channel, command.request);
            } else {
                await setStatus(item, entry.previous);
            }
            ticked.delete(itemKey(item));
        } catch (error) {
            report(error);
        }
    }

    async function tick(item: AgendaItemView, title: string): Promise<void> {
        const bucket = bucketOf(item);
        if (bucket === null) {
            return;
        }
        const entry = { ...tickedEntry(lists.value[bucket], item), bucket, previous: statusOf(item) };
        ticked.set(itemKey(item), entry);
        try {
            await setStatus(item, 'done');
            const message = item.kind === 'post' ? t('next.postTicked', { kind: title }) : t('next.ticked', { title });
            toast.success(message, { label: t('common.undo'), run: () => untick(item) });
        } catch (error) {
            ticked.delete(itemKey(item));
            report(error);
        }
    }

    async function changeStatus(item: AgendaItemView, status: WorkStatus): Promise<void> {
        try {
            await setStatus(item, status);
        } catch (error) {
            report(error);
        }
    }

    return { loaded, view, songs, releases, lists, tickedKeys, tick, untick, changeStatus };
}
