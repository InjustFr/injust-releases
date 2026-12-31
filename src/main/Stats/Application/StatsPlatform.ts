import type { Instant } from '../../Shared/Domain/Instant';
import type { MetricValues } from '../Domain/Metrics';

export interface FetchedPost {
    readonly id: string;
    readonly publishedAt: Instant;
    readonly caption: string | null;
    readonly isVideo: boolean;
    readonly metrics: MetricValues;
}

export interface StatsPlatform {
    check(token: string): Promise<void>;
    renew(token: string, signal: AbortSignal): Promise<{ token: string; lastsMs: number }>;
    posts(token: string, signal: AbortSignal): Promise<FetchedPost[]>;
}

export interface TokenVault {
    seal(secret: string): string;
    open(sealed: string): string | null;
}

export interface WorkQueue {
    enqueue<T>(work: () => T): Promise<T>;
}
