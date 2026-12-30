import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import { ShootDayOutOfRange } from './Exception/ShootDayOutOfRange';
import { ShootMixesSeries } from './Exception/ShootMixesSeries';
import { POST_DAY_RANGE } from './PublishingConstants';

export interface ShootData {
    id: Id<'Shoot'>;
    day: Day;
    seriesId: Id<'Series'> | null;
    createdAt: Instant;
}

export class Shoot {
    private constructor(private readonly data: ShootData) {}

    static on(id: Id<'Shoot'>, day: Day, seriesId: Id<'Series'> | null, today: Day, now: Instant): Shoot {
        if (day.isAfter(today) || day.daysUntil(today) > POST_DAY_RANGE) {
            throw new ShootDayOutOfRange();
        }
        return new Shoot({ id, day, seriesId, createdAt: now });
    }

    static seriesOf(videos: readonly (Id<'Series'> | null)[]): Id<'Series'> | null {
        const [first = null] = videos;
        if (videos.some((seriesId) => seriesId !== first)) {
            throw new ShootMixesSeries();
        }
        return first;
    }

    static restore(data: ShootData): Shoot {
        return new Shoot({ ...data });
    }

    toState(): ShootData {
        return { ...this.data };
    }

    id(): Id<'Shoot'> {
        return this.data.id;
    }

    day(): Day {
        return this.data.day;
    }

    seriesId(): Id<'Series'> | null {
        return this.data.seriesId;
    }

    createdAt(): Instant {
        return this.data.createdAt;
    }
}
