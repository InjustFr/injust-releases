import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { RequestOf } from '../../../contract/channels';
import type { DayString, SeriesEpisodesView, SeriesListView, SeriesView } from '../../../contract/views';
import { createdId, undoChooseRhythm, undoCreate, undoDelete, undoEdit, undoState, type SeriesUndo } from '../domain/series/undo';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useDayFormat } from './useDayFormat';
import { useSubmit } from './useSubmit';
import { useToast } from './useToast';

export function useSeriesList() {
    const api = useApi();
    const { fail } = useSubmit();
    const view = ref<SeriesListView | null>(null);

    void api.load('show-series', {}, view, fail).catch(() => undefined);

    return { view };
}

export function useSeriesEpisodes(seriesId: string) {
    const api = useApi();
    const { fail } = useSubmit();
    const view = ref<SeriesEpisodesView | null>(null);

    void api.load('show-series-episodes', { seriesId }, view, fail).catch(() => undefined);

    return { view };
}

export function useSeriesActions() {
    const api = useApi();
    const toast = useToast();
    const confirm = useConfirm();
    const format = useDayFormat();
    const { t } = useI18n();

    const fail = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    const undoAction = (command: SeriesUndo | null) =>
        command === null
            ? null
            : {
                  label: t('common.undo'),
                  run: async () => {
                      try {
                          await api.change(command.channel, command.request);
                      } catch (error) {
                          fail(error);
                      }
                  },
              };

    async function create(request: RequestOf<'create-series'>): Promise<void> {
        const after = await api.change('create-series', request);
        const id = createdId(after, request.name);
        toast.success(t('series.toast.created', { name: request.name.trim() }), undoAction(id === null ? null : undoCreate(id)));
    }

    async function save(series: SeriesView, request: RequestOf<'edit-series'>): Promise<void> {
        const { days } = await api.change('edit-series', request);
        toast.success(t('series.toast.saved', { name: request.name.trim() }), undoAction(undoEdit(series, request, days)));
    }

    async function pause(series: SeriesView): Promise<void> {
        try {
            const { days } = await api.change('set-series-state', { seriesId: series.id, state: 'paused' });
            toast.success(t('series.toast.paused', { name: series.name }), undoAction(undoState(series, days)));
        } catch (error) {
            fail(error);
        }
    }

    async function end(series: SeriesView): Promise<void> {
        const confirmed = await confirm.ask({
            title: t('series.confirm.end.title', { name: series.name }),
            body: t('series.confirm.end.body'),
            action: t('series.confirm.end.action'),
            danger: true,
        });
        if (!confirmed) {
            return;
        }
        try {
            const { days } = await api.change('set-series-state', { seriesId: series.id, state: 'ended' });
            toast.success(t('series.toast.ended', { name: series.name }), undoAction(undoState(series, days)));
        } catch (error) {
            fail(error);
        }
    }

    async function keep(series: SeriesView, firstOn: DayString, everyDays: number): Promise<void> {
        const { days } = await api.change('set-series-state', { seriesId: series.id, state: 'active', firstOn, everyDays });
        toast.success(
            t('series.toast.kept', { name: series.name, day: format.value.dayYear(firstOn) }),
            undoAction(undoState(series, days)),
        );
    }

    async function resume(series: SeriesView, firstOn: DayString, everyDays: number): Promise<void> {
        const state = series.pilot === null ? 'active' : 'pilot';
        const { days } = await api.change('set-series-state', { seriesId: series.id, state, firstOn, everyDays });
        toast.success(
            t('series.toast.resumed', { name: series.name, day: format.value.dayYear(firstOn) }),
            undoAction(undoState(series, days)),
        );
    }

    async function feedRhythm(before: SeriesListView, seriesId: string | null): Promise<void> {
        const after = await api.change('choose-rhythm-series', { seriesId });
        const name = after.rhythmSeries?.name ?? null;
        toast.success(
            name === null ? t('series.toast.feedsNone') : t('series.toast.feeds', { name }),
            undoAction(undoChooseRhythm(before)),
        );
    }

    async function remove(series: SeriesView, today: DayString): Promise<void> {
        const confirmed = await confirm.ask({
            title: t('series.confirm.delete.title', { name: series.name }),
            body: t('series.confirm.delete.body'),
            action: t('series.confirm.delete.action'),
            danger: true,
        });
        if (!confirmed) {
            return;
        }
        try {
            await api.change('delete-series', { seriesId: series.id });
            toast.success(t('series.toast.deleted', { name: series.name }), undoAction(undoDelete(series, today)));
        } catch (error) {
            fail(error);
        }
    }

    const list = (): Promise<SeriesListView> => api.get('show-series', {});

    return { list, create, save, pause, end, keep, resume, feedRhythm, remove, fail };
}
