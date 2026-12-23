import type { RequestOf } from '../../../contract/channels';
import type { DayString, SeriesListView, SeriesView } from '../../../contract/views';
import { nextOnGrid } from './cadence';

type SeriesUndoChannel = 'create-series' | 'edit-series' | 'set-series-state' | 'delete-series' | 'choose-rhythm-series';

export type SeriesUndo = { [C in SeriesUndoChannel]: { channel: C; request: RequestOf<C> } }[SeriesUndoChannel];

const fieldsOf = (series: SeriesView) => ({
    name: series.name,
    premise: series.premise,
    rules: series.rules,
    kind: series.kind,
    videosPerShoot: series.videosPerShoot,
});

export function undoEdit(before: SeriesView, request: RequestOf<'edit-series'>): SeriesUndo {
    const cadence =
        request.everyDays !== undefined && before.firstOn !== null ? { everyDays: before.everyDays, firstOn: before.firstOn } : {};
    return { channel: 'edit-series', request: { seriesId: before.id, ...fieldsOf(before), ...cadence } };
}

export function undoState(before: SeriesView): SeriesUndo {
    const cadence = before.firstOn === null ? {} : { firstOn: before.firstOn, everyDays: before.everyDays };
    return { channel: 'set-series-state', request: { seriesId: before.id, state: before.state, ...cadence } };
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
            firstOn: nextOnGrid(deleted.firstOn, deleted.everyDays, today),
            state: deleted.state,
        },
    };
}

export function undoChooseRhythm(before: Pick<SeriesListView, 'rhythmSeries'>): SeriesUndo {
    return { channel: 'choose-rhythm-series', request: { seriesId: before.rhythmSeries?.id ?? null } };
}
