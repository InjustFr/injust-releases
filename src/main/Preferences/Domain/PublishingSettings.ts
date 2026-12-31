import type { Day } from '../../Shared/Domain/Day';
import { CadenceOutOfRange } from './Exception/CadenceOutOfRange';
import { PostPlatforms } from './PostPlatforms';

export const EVERY_DAYS_MIN = 1;
export const EVERY_DAYS_MAX = 7;
export const WEEK_POSTS_MIN = 0;
export const WEEK_POSTS_MAX = 3;
export const SHOOT_BATCH_MIN = 1;
export const SHOOT_BATCH_MAX = 60;
export const SHOOT_BATCH_DEFAULT = 20;

export interface RhythmPeriod {
    readonly until: Day;
    readonly everyDays: number;
}

const inRange = (value: number, min: number, max: number): boolean => Number.isInteger(value) && value >= min && value <= max;

export class PublishingSettings {
    private constructor(
        readonly everyDays: number,
        readonly dayBefore: number,
        readonly releaseDay: number,
        readonly dayAfter: number,
        readonly platforms: PostPlatforms,
        readonly shootBatch: number,
        private readonly earlier: readonly RhythmPeriod[] = [],
    ) {}

    static of(
        everyDays: number,
        dayBefore: number,
        releaseDay: number,
        dayAfter: number,
        platforms: PostPlatforms,
        shootBatch: number,
    ): PublishingSettings {
        if (
            !inRange(everyDays, EVERY_DAYS_MIN, EVERY_DAYS_MAX) ||
            ![dayBefore, releaseDay, dayAfter].every((count) => inRange(count, WEEK_POSTS_MIN, WEEK_POSTS_MAX)) ||
            !inRange(shootBatch, SHOOT_BATCH_MIN, SHOOT_BATCH_MAX)
        ) {
            throw new CadenceOutOfRange();
        }
        return new PublishingSettings(everyDays, dayBefore, releaseDay, dayAfter, platforms, shootBatch);
    }

    static defaults(): PublishingSettings {
        return new PublishingSettings(2, 1, 3, 1, PostPlatforms.defaults(), SHOOT_BATCH_DEFAULT);
    }

    earlierRhythms(): readonly RhythmPeriod[] {
        return this.earlier;
    }

    withEarlierRhythms(periods: readonly RhythmPeriod[]): PublishingSettings {
        const ordered = periods.every((period, index) => {
            const previous = periods[index - 1];
            return (
                inRange(period.everyDays, EVERY_DAYS_MIN, EVERY_DAYS_MAX) &&
                (previous === undefined || previous.until.isBefore(period.until))
            );
        });
        if (!ordered) {
            throw new CadenceOutOfRange();
        }
        return new PublishingSettings(this.everyDays, this.dayBefore, this.releaseDay, this.dayAfter, this.platforms, this.shootBatch, [
            ...periods,
        ]);
    }

    changedOn(today: Day, next: PublishingSettings): PublishingSettings {
        if (next.everyDays === this.everyDays) {
            return next.withEarlierRhythms(this.earlier);
        }
        const last = this.earlier.at(-1);
        const periods =
            last !== undefined && !last.until.isBefore(today)
                ? [...this.earlier]
                : [...this.earlier, { until: today, everyDays: this.everyDays }];
        const closing = periods.at(-1);
        return next.withEarlierRhythms(
            closing?.until.equals(today) === true && closing.everyDays === next.everyDays ? periods.slice(0, -1) : periods,
        );
    }

    everyOn(day: Day): number {
        return this.earlier.find((period) => day.isBefore(period.until))?.everyDays ?? this.everyDays;
    }

    onGrid(day: Day): boolean {
        const index = this.earlier.findIndex((period) => day.isBefore(period.until));
        const start = this.earlier[(index === -1 ? this.earlier.length : index) - 1]?.until.epochDays() ?? 0;
        const every = this.everyOn(day);
        return (((day.epochDays() - start) % every) + every) % every === 0;
    }

    weekPosts(): number {
        return this.dayBefore + this.releaseDay + this.dayAfter;
    }
}
