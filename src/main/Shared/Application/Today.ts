import { Day } from '../Domain/Day';
import type { Instant } from '../Domain/Instant';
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
