import { Day } from '../Domain/Shared/Day';
import type { Instant } from '../Domain/Shared/Instant';
import type { Clock } from './Clock';

export class Today {
    constructor(private readonly clock: Clock) {}

    date(): Day {
        return Day.at(this.clock.now(), this.clock.zone());
    }

    now(): Instant {
        return this.clock.now();
    }
}
