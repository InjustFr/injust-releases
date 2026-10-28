import { CadenceOutOfRange } from './Exception/CadenceOutOfRange';
import { PostPlatforms } from './PostPlatforms';

export const EVERY_DAYS_MIN = 1;
export const EVERY_DAYS_MAX = 7;
export const WEEK_POSTS_MIN = 0;
export const WEEK_POSTS_MAX = 3;
export const SHOOT_BATCH_MIN = 1;
export const SHOOT_BATCH_MAX = 60;
export const SHOOT_BATCH_DEFAULT = 20;

const inRange = (value: number, min: number, max: number): boolean => Number.isInteger(value) && value >= min && value <= max;

export class PublishingSettings {
    private constructor(
        readonly everyDays: number,
        readonly dayBefore: number,
        readonly releaseDay: number,
        readonly dayAfter: number,
        readonly platforms: PostPlatforms,
        readonly shootBatch: number,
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

    weekPosts(): number {
        return this.dayBefore + this.releaseDay + this.dayAfter;
    }
}
