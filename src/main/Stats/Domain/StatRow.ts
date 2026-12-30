import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import { StatRowNotMatchable } from './Exception/StatRowNotMatchable';
import type { Metrics } from './Metrics';
import type { StatGrain } from './StatGrain';
import { StatMatch } from './StatMatch';
import type { StatSource } from './StatSource';

export interface StatRowData {
    readonly id: Id<'StatRow'>;
    readonly importId: Id<'StatImport'>;
    readonly source: StatSource;
    readonly grain: StatGrain;
    readonly externalKey: string;
    readonly day: Day | null;
    readonly publishedAt: string | null;
    readonly label: string | null;
    readonly isVideo: boolean;
    readonly songId: Id<'Song'> | null;
    readonly postKey: string | null;
    readonly match: StatMatch;
    readonly metrics: Metrics;
}

export interface RowMatch {
    readonly match: StatMatch;
    readonly songId: Id<'Song'> | null;
    readonly postKey: string | null;
}

export class StatRow {
    private constructor(private data: StatRowData) {}

    static restore(data: StatRowData): StatRow {
        return new StatRow(data);
    }

    toState(): StatRowData {
        return this.data;
    }

    id(): Id<'StatRow'> {
        return this.data.id;
    }

    source(): StatSource {
        return this.data.source;
    }

    externalKey(): string {
        return this.data.externalKey;
    }

    isVideo(): boolean {
        return this.data.isVideo;
    }

    match(): StatMatch {
        return this.data.match;
    }

    matchSong(songId: Id<'Song'>, how: StatMatch): void {
        this.data = { ...this.data, songId, postKey: null, match: how };
    }

    matchPost(postKey: string, songId: Id<'Song'> | null, how: StatMatch): void {
        if (!this.data.isVideo) {
            throw new StatRowNotMatchable();
        }
        this.data = { ...this.data, songId, postKey, match: how };
    }

    ignore(): void {
        this.data = { ...this.data, songId: null, postKey: null, match: StatMatch.Ignored };
    }

    settle(result: RowMatch): void {
        this.data = { ...this.data, songId: result.songId, postKey: result.postKey, match: result.match };
    }
}
