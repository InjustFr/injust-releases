import { Day } from '../Shared/Day';
import { SeriesCadenceOutOfRange } from './Exception/SeriesCadenceOutOfRange';
import { SERIES_EVERY_MAX, SERIES_EVERY_MIN } from './SeriesConstants';

export interface Cadence {
    readonly first: Day;
    readonly everyDays: number;
}

export interface SeriesPeriod extends Cadence {
    readonly last: Day;
}

const checkedEvery = (everyDays: number): number => {
    if (!Number.isInteger(everyDays) || everyDays < SERIES_EVERY_MIN || everyDays > SERIES_EVERY_MAX) {
        throw new SeriesCadenceOutOfRange();
    }
    return everyDays;
};

export const SeriesCadence = {
    checkedEvery,

    parse(raw: string): SeriesPeriod[] {
        if (raw === '') {
            return [];
        }
        return raw.split(',').map((entry) => {
            const [first = '', everyDays = '', last = ''] = entry.split(':');
            return { first: Day.of(first), everyDays: checkedEvery(Number(everyDays)), last: Day.of(last) };
        });
    },

    format(periods: readonly SeriesPeriod[]): string {
        return periods.map((period) => `${period.first.toString()}:${String(period.everyDays)}:${period.last.toString()}`).join(',');
    },

    same(a: Cadence | null, b: Cadence | null): boolean {
        return a === null || b === null ? a === b : a.everyDays === b.everyDays && a.first.equals(b.first);
    },

    days(cadence: Cadence, last: Day | null, until: Day): Day[] {
        const end = last === null || until.isBefore(last) ? until : last;
        const days: Day[] = [];
        for (let day = cadence.first; !day.isAfter(end); day = day.plus(cadence.everyDays)) {
            days.push(day);
        }
        return days;
    },

    onGrid(cadence: Cadence, day: Day): boolean {
        const offset = cadence.first.daysUntil(day);
        return offset >= 0 && offset % cadence.everyDays === 0;
    },

    nextAfter(cadence: Cadence, day: Day): Day {
        const offset = cadence.first.daysUntil(day);
        return offset < 0 ? cadence.first : cadence.first.plus((Math.floor(offset / cadence.everyDays) + 1) * cadence.everyDays);
    },

    closed(periods: readonly SeriesPeriod[], current: Cadence, last: Day, keepEmpty = false): SeriesPeriod[] {
        return last.isBefore(current.first) && !keepEmpty
            ? [...periods]
            : [...periods, { first: current.first, everyDays: current.everyDays, last }];
    },

    rejoined(periods: readonly SeriesPeriod[], next: Cadence): { periods: SeriesPeriod[]; current: Cadence } | null {
        const previous = periods.at(-1);
        if (
            previous?.everyDays !== next.everyDays ||
            !SeriesCadence.onGrid(previous, next.first) ||
            SeriesCadence.nextAfter(previous, previous.last).isBefore(next.first)
        ) {
            return null;
        }
        return { periods: periods.slice(0, -1), current: { first: previous.first, everyDays: previous.everyDays } };
    },
};
