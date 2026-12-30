import type { DayString, SeriesView } from '../../../../contract/views';
import { addDays, daysBetween } from '../dates/days';

export type Every = { key: 'series.every.weekly' | 'series.every.fortnightly'; day: DayString } | { key: 'series.every.days'; n: number };

export type CadenceLine = { key: 'series.cadence.rhythm' } | { every: Every; day: DayString };

export function everyOf(everyDays: number, firstOn: DayString): Every {
    if (everyDays === 7) {
        return { key: 'series.every.weekly', day: firstOn };
    }
    if (everyDays === 14) {
        return { key: 'series.every.fortnightly', day: firstOn };
    }
    return { key: 'series.every.days', n: everyDays };
}

export function cadenceLine(series: Pick<SeriesView, 'feedsRhythm' | 'everyDays' | 'firstOn'>): CadenceLine | null {
    if (series.feedsRhythm) {
        return { key: 'series.cadence.rhythm' };
    }
    return series.firstOn === null ? null : { every: everyOf(series.everyDays, series.firstOn), day: series.firstOn };
}

export function nextOnGrid(firstOn: DayString, everyDays: number, from: DayString): DayString {
    const gap = daysBetween(firstOn, from);
    return gap <= 0 ? firstOn : addDays(firstOn, Math.ceil(gap / everyDays) * everyDays);
}
