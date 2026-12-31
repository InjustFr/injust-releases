import type { Day } from '../../Shared/Domain/Day';
import type { Instant } from '../../Shared/Domain/Instant';
import type { MetricValues } from '../Domain/Metrics';

export interface FetchedPost {
    readonly id: string;
    readonly publishedAt: Instant;
    readonly caption: string | null;
    readonly isVideo: boolean;
    readonly metrics: MetricValues;
}

export interface FetchContext {
    readonly signal: AbortSignal;
    readonly now: Instant;
    readonly today: Day;
    readonly keep: (secret: string) => Promise<void>;
}

export interface StatsPlatform {
    posts(secret: string, context: FetchContext): Promise<FetchedPost[]>;
    renew?(secret: string, signal: AbortSignal): Promise<{ token: string; lastsMs: number }>;
}

export interface TokenPlatform extends StatsPlatform {
    check(token: string): Promise<void>;
}

export interface TokenVault {
    seal(secret: string): string;
    open(sealed: string): string | null;
}

export interface WorkQueue {
    enqueue<T>(work: () => T): Promise<T>;
}
