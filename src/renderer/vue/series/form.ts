import type { RequestOf, SeriesRequest } from '../../../contract/channels';
import type { DayString, PostKind, SeriesView } from '../../../contract/views';
import { addDays } from '../dates/days';
import { nextOnGrid } from './cadence';

export interface SeriesForm {
    name: string;
    premise: string;
    rules: string;
    kind: PostKind | null;
    videosPerShoot: number | null;
    everyDays: number | null;
    firstOn: DayString | null;
    pilot: boolean;
}

const blankToNull = (value: string): string | null => (value.trim() === '' ? null : value);

export function blankSeriesForm(today: DayString): SeriesForm {
    return { name: '', premise: '', rules: '', kind: null, videosPerShoot: 1, everyDays: 7, firstOn: addDays(today, 1), pilot: true };
}

export function showsCadence(series: Pick<SeriesView, 'feedsRhythm' | 'firstOn'>): boolean {
    return !series.feedsRhythm && series.firstOn !== null;
}

export function seriesFormOf(series: SeriesView, today: DayString): SeriesForm {
    const tomorrow = addDays(today, 1);
    return {
        name: series.name,
        premise: series.premise ?? '',
        rules: series.rules ?? '',
        kind: series.kind,
        videosPerShoot: series.videosPerShoot,
        everyDays: series.everyDays,
        firstOn: series.firstOn === null ? tomorrow : nextOnGrid(series.firstOn, series.everyDays, tomorrow),
        pilot: series.state === 'pilot',
    };
}

function fieldsOf(form: SeriesForm, videosPerShoot: number): SeriesRequest {
    return {
        name: form.name,
        premise: blankToNull(form.premise),
        rules: blankToNull(form.rules),
        kind: form.kind,
        videosPerShoot,
    };
}

export function createRequest(form: SeriesForm): RequestOf<'create-series'> | null {
    if (form.videosPerShoot === null || form.everyDays === null || form.firstOn === null) {
        return null;
    }
    return {
        ...fieldsOf(form, form.videosPerShoot),
        everyDays: form.everyDays,
        firstOn: form.firstOn,
        state: form.pilot ? 'pilot' : 'active',
    };
}

export function editRequest(series: SeriesView, initial: SeriesForm, form: SeriesForm): RequestOf<'edit-series'> {
    const request = { seriesId: series.id, ...fieldsOf(form, form.videosPerShoot ?? series.videosPerShoot) };
    const changed = form.everyDays !== initial.everyDays || form.firstOn !== initial.firstOn;
    if (!showsCadence(series) || !changed || form.everyDays === null || form.firstOn === null) {
        return request;
    }
    return { ...request, everyDays: form.everyDays, firstOn: form.firstOn };
}
