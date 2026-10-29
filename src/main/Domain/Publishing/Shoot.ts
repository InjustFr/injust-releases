import type { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import type { Instant } from '../Shared/Instant';
import { ShootDayOutOfRange } from './Exception/ShootDayOutOfRange';
import { POST_DAY_RANGE } from './PublishingConstants';

export interface ShootData {
    id: Id<'Shoot'>;
    day: Day;
    createdAt: Instant;
}

export class Shoot {
    private constructor(private readonly data: ShootData) {}

    static on(id: Id<'Shoot'>, day: Day, today: Day, now: Instant): Shoot {
        if (day.isAfter(today) || day.daysUntil(today) > POST_DAY_RANGE) {
            throw new ShootDayOutOfRange();
        }
        return new Shoot({ id, day, createdAt: now });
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

    createdAt(): Instant {
        return this.data.createdAt;
    }
}
