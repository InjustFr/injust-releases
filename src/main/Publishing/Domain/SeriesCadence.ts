import { SeriesCadenceOutOfRange } from './Exception/SeriesCadenceOutOfRange';
import type { Day } from '../../Shared/Domain/Day';
import { SERIES_EVERY_MAX, SERIES_EVERY_MIN } from './SeriesConstants';

export interface Cadence {
    readonly first: Day;
    readonly everyDays: number;
}

const checkedEvery = (everyDays: number): number => {
    if (!Number.isInteger(everyDays) || everyDays < SERIES_EVERY_MIN || everyDays > SERIES_EVERY_MAX) {
        throw new SeriesCadenceOutOfRange();
    }
    return everyDays;
};

export const SeriesCadence = {
    checkedEvery,

    between(cadence: Cadence, from: Day, until: Day): Day[] {
        const offset = cadence.first.daysUntil(from);
        let day = offset <= 0 ? cadence.first : cadence.first.plus(Math.ceil(offset / cadence.everyDays) * cadence.everyDays);
        const days: Day[] = [];
        for (; !day.isAfter(until); day = day.plus(cadence.everyDays)) {
            days.push(day);
        }
        return days;
    },

    nextAfter(cadence: Cadence, day: Day): Day {
        const offset = cadence.first.daysUntil(day);
        return offset < 0 ? cadence.first : cadence.first.plus((Math.floor(offset / cadence.everyDays) + 1) * cadence.everyDays);
    },
};
