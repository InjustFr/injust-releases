import { Day } from '../../Shared/Domain/Day';
import type { Instant } from '../../Shared/Domain/Instant';
import { StatsFailure } from './StatsFailure';
import type { StatSource } from './StatSource';

const DAY_MS = 86_400_000;
const RENEW_FIRST_AFTER_MS = DAY_MS;
const RENEW_BEFORE_END_MS = 30 * DAY_MS;

export interface StatsConnectionData {
    readonly platform: StatSource;
    readonly connectionId: string;
    readonly sealedToken: string;
    readonly savedAt: Instant;
    readonly endsAt: Instant | null;
    readonly lastGoodAt: Instant | null;
    readonly lastError: StatsFailure | null;
    readonly refused: boolean;
    readonly reels: number | null;
}

export class StatsConnection {
    private constructor(private data: StatsConnectionData) {}

    static open(
        platform: StatSource,
        connectionId: string,
        sealedToken: string,
        now: Instant,
        previous: StatsConnection | null,
    ): StatsConnection {
        return new StatsConnection({
            platform,
            connectionId,
            sealedToken,
            savedAt: now,
            endsAt: null,
            lastGoodAt: previous?.data.lastGoodAt ?? null,
            lastError: null,
            refused: false,
            reels: previous?.data.reels ?? null,
        });
    }

    static restore(data: StatsConnectionData): StatsConnection {
        return new StatsConnection(data);
    }

    toState(): StatsConnectionData {
        return this.data;
    }

    id(): string {
        return this.data.connectionId;
    }

    dueOn(today: Day, zone: string): boolean {
        return !this.data.refused && (this.data.lastGoodAt === null || today.isAfter(Day.at(this.data.lastGoodAt, zone)));
    }

    renewalDue(now: Instant): boolean {
        const { savedAt, endsAt } = this.data;
        return endsAt === null ? !now.isBefore(savedAt.plusMs(RENEW_FIRST_AFTER_MS)) : !now.isBefore(endsAt.plusMs(-RENEW_BEFORE_END_MS));
    }

    kept(sealedToken: string): void {
        this.data = { ...this.data, sealedToken };
    }

    renewed(sealedToken: string, endsAt: Instant): void {
        this.data = { ...this.data, sealedToken, endsAt };
    }

    succeeded(now: Instant, reels: number): void {
        this.data = { ...this.data, lastGoodAt: now, lastError: null, reels };
    }

    failed(failure: StatsFailure): void {
        this.data = { ...this.data, lastError: failure, refused: failure === StatsFailure.Refused };
    }
}
