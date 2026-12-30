import type { DayString } from '../../../../contract/views';
import { addDays } from '../dates/days';

export type OffsetKey = 'plan.offset.before' | 'plan.offset.day' | 'plan.offset.after';

export interface OffsetLabel {
    key: OffsetKey;
    n: number;
}

export function offsetLabel(days: number): OffsetLabel {
    if (days === 0) {
        return { key: 'plan.offset.day', n: 0 };
    }
    return days < 0 ? { key: 'plan.offset.before', n: -days } : { key: 'plan.offset.after', n: days };
}

export const WEEKS_BEFORE = 16;
export const WEEKS_AFTER = 8;

export interface WeekOffset {
    weeks: number;
    offsetDays: number;
    day: DayString | null;
}

export function weekOffsets(releaseOn: DayString | null): WeekOffset[] {
    return Array.from({ length: WEEKS_BEFORE + WEEKS_AFTER + 1 }, (_, index) => {
        const weeks = index - WEEKS_BEFORE;
        const offsetDays = weeks * 7;
        return { weeks, offsetDays, day: releaseOn === null ? null : addDays(releaseOn, offsetDays) };
    });
}
