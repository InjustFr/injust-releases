import type { Release } from '../../Catalog/Domain/Release';
import { ReleaseOrder } from '../../Catalog/Domain/ReleaseOrder';
import type { Day } from '../../Shared/Domain/Day';
import type { Plan } from './Plan';

export const SINGLE_SPACING_DAYS = 28;

export interface SingleDate {
    readonly day: Day;
    readonly slot: number | null;
}

function fallback(parentDay: Day, scheduled: readonly Release[]): Day {
    const cap = parentDay.plus(-SINGLE_SPACING_DAYS).fridayOnOrBefore();
    const latest = scheduled.at(-1)?.releaseOn() ?? null;
    if (latest === null) {
        return cap;
    }
    const day = latest.plus(SINGLE_SPACING_DAYS).fridayOnOrBefore();
    return day.isAfter(cap) ? cap : day;
}

export const SingleDates = {
    defaultDate(parent: Release, parentPlan: Plan, singles: readonly Release[], today: Day): SingleDate | null {
        const parentDay = parent.releaseOn();
        if (parentDay === null) {
            return null;
        }
        const scheduled = ReleaseOrder.scheduled(singles);
        const open = parentPlan.slotSteps().find((slot) => scheduled.length < slot.rank);
        const openDay = open === undefined ? null : parentPlan.deadlineOf(open.step, parentDay);
        const date: SingleDate =
            open === undefined || openDay === null
                ? { day: fallback(parentDay, scheduled), slot: null }
                : { day: openDay, slot: open.rank };
        return date.day.isBefore(today) ? null : date;
    },
};
