import type { Clock } from '../../Application/Clock';
import { Instant } from '../../Domain/Shared/Instant';

export class SystemClock implements Clock {
    private readonly timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    now(): Instant {
        return Instant.ofEpochMs(Date.now());
    }

    zone(): string {
        return this.timeZone;
    }
}
