import type { Clock } from '../../Application/Clock';
import { Instant } from '../../Domain/Shared/Instant';

export class OffsetClock implements Clock {
    private readonly offsetMs: number;
    private readonly timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    constructor(start: string) {
        this.offsetMs = Instant.of(start).epochMs() - Date.now();
    }

    now(): Instant {
        return Instant.ofEpochMs(Date.now() + this.offsetMs);
    }

    zone(): string {
        return this.timeZone;
    }
}
