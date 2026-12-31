import type { Day } from '../../Shared/Domain/Day';
import type { Metrics } from './Metrics';
import type { StatGrain } from './StatGrain';
import type { StatSource } from './StatSource';

export interface SongHint {
    readonly title: string;
    readonly releaseDate: Day | null;
}

export interface StatRecord {
    readonly source: StatSource;
    readonly grain: StatGrain;
    readonly externalKey: string;
    readonly day: Day | null;
    readonly publishedAt: string | null;
    readonly label: string | null;
    readonly isVideo: boolean;
    readonly songHint: SongHint | null;
    readonly metrics: Metrics;
}
