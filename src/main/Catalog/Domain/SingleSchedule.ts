import type { Day } from '../../Shared/Domain/Day';
import type { Instant } from '../../Shared/Domain/Instant';
import { SingleNotBeforeParent } from './Exception/SingleNotBeforeParent';
import { SingleShiftedIntoThePast } from './Exception/SingleShiftedIntoThePast';
import type { Release } from './Release';

export interface DatedRelease {
    readonly title: string;
    readonly day: Day;
}

export const SingleSchedule = {
    ensureBefore(single: DatedRelease, parent: DatedRelease): void {
        if (!single.day.isBefore(parent.day)) {
            throw new SingleNotBeforeParent(single.title, parent.title, parent.day.toString());
        }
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
