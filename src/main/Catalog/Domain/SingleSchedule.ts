import type { Plan } from '../../Planning/Domain/Plan';
import type { Day } from '../../Shared/Domain/Day';
import type { Instant } from '../../Shared/Domain/Instant';
import { SingleNotBeforeParent } from './Exception/SingleNotBeforeParent';
import { SingleShiftedIntoThePast } from './Exception/SingleShiftedIntoThePast';
import type { Release } from './Release';
import { ReleaseOrder } from './ReleaseOrder';

export const SINGLE_SPACING_DAYS = 28;

export interface DatedRelease {
    readonly title: string;
    readonly day: Day;
}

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

export const SingleSchedule = {
    ensureBefore(single: DatedRelease, parent: DatedRelease): void {
        if (!single.day.isBefore(parent.day)) {
            throw new SingleNotBeforeParent(single.title, parent.title, parent.day.toString());
        }
    },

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

    shift(singles: readonly Release[], delta: number, today: Day, now: Instant): void {
        const moves = singles.flatMap((single) => {
            const day = single.releaseOn();
            return day === null || single.isOut(today) ? [] : [{ single, day: day.plus(delta) }];
        });
        for (const move of moves) {
            if (!move.day.isAfter(today)) {
                throw new SingleShiftedIntoThePast(move.single.title(), move.day.toString());
            }
        }
        for (const move of moves) {
            move.single.reschedule(move.day, today, now);
        }
    },
};
