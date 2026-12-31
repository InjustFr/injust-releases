import type { RequestOf } from '../../../../contract/channels';
import type { DayString, SeriesDayView, SeriesListView, SeriesView } from '../../../../contract/views';
import { addDays } from '../dates/days';
import { nextOnGrid } from './cadence';

type SeriesUndoChannel = 'create-series' | 'edit-series' | 'set-series-state' | 'delete-series' | 'choose-rhythm-series';

export type SeriesUndo = { [C in SeriesUndoChannel]: { channel: C; request: RequestOf<C> } }[SeriesUndoChannel];

const fieldsOf = (series: SeriesView) => ({
    name: series.name,
    premise: series.premise,
    rules: series.rules,
    videos: series.videos.map(({ day, kind }) => ({ day, kind })),
    videosPerShoot: series.videosPerShoot,
});

export function undoEdit(before: SeriesView, request: RequestOf<'edit-series'>, days: SeriesDayView[]): SeriesUndo {
    const moved = request.everyDays !== undefined || Math.min(...request.videos.map((video) => video.day)) > 1;
    const cadence = moved && before.firstOn !== null ? { everyDays: before.everyDays, firstOn: before.firstOn } : {};
    return { channel: 'edit-series', request: { seriesId: before.id, ...fieldsOf(before), ...cadence, days } };
}

export function undoState(before: SeriesView, days: SeriesDayView[]): SeriesUndo {
    const cadence = before.firstOn === null ? {} : { firstOn: before.firstOn, everyDays: before.everyDays };
    return { channel: 'set-series-state', request: { seriesId: before.id, state: before.state, ...cadence, days } };
}

export function createdId(after: SeriesListView, name: string): string | null {
    const wanted = name.normalize('NFC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase();
    return after.series.find((series) => series.name.toLocaleLowerCase() === wanted)?.id ?? null;
}

export function undoCreate(seriesId: string): SeriesUndo {
    return { channel: 'delete-series', request: { seriesId } };
}

export function undoDelete(deleted: SeriesView, today: DayString): SeriesUndo {
    if (deleted.firstOn === null) {
        return { channel: 'create-series', request: { ...fieldsOf(deleted), everyDays: deleted.everyDays, state: deleted.state } };
    }
    return {
        channel: 'create-series',
        request: {
            ...fieldsOf(deleted),
            everyDays: deleted.everyDays,
            firstOn: nextOnGrid(
                deleted.firstOn,
                deleted.everyDays,
                addDays(today, 1 - Math.max(...deleted.videos.map((video) => video.day))),
            ),
            state: deleted.state,
        },
    };
}

export function undoChooseRhythm(before: Pick<SeriesListView, 'rhythmSeries'>): SeriesUndo {
    return { channel: 'choose-rhythm-series', request: { seriesId: before.rhythmSeries?.id ?? null } };
}
