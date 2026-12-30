import type { Clock } from '../../src/main/Shared/Application/Clock';
import { Instant } from '../../src/main/Shared/Domain/Instant';

export class FrozenClock implements Clock {
    private current: Instant;

    constructor(
        now = '2026-10-08T09:00:00+02:00',
        private readonly timeZone = 'Europe/Paris',
    ) {
        this.current = Instant.of(now);
    }

    now(): Instant {
        return this.current;
    }

    zone(): string {
        return this.timeZone;
    }

    set(now: string): void {
        this.current = Instant.of(now);
    }

    advance(ms: number): void {
        this.current = this.current.plusMs(ms);
    }
}
