import type { DayString } from '../../../contract/views';
import { fridayOnOrAfter } from '../dates/days';

const WEEK = 7;

export interface WeekGroup<T> {
    weekEnd: DayString;
    items: T[];
}

export function groupByFriday<T>(items: readonly T[], dayOf: (item: T) => DayString): WeekGroup<T>[] {
    const groups: WeekGroup<T>[] = [];
    for (const item of items) {
        const weekEnd = fridayOnOrAfter(dayOf(item));
        const last = groups.at(-1);
        if (last?.weekEnd === weekEnd) {
            last.items.push(item);
        } else {
            const existing = groups.find((group) => group.weekEnd === weekEnd);
            if (existing === undefined) {
                groups.push({ weekEnd, items: [item] });
            } else {
                existing.items.push(item);
            }
        }
    }
    return groups.sort((a, b) => (a.weekEnd < b.weekEnd ? -1 : a.weekEnd > b.weekEnd ? 1 : 0));
}

export function planWeekOf(offsetDays: number): number {
    return Math.ceil(offsetDays / WEEK) + 0;
}
