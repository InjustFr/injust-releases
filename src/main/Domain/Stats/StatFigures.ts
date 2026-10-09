import type { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import { Metrics } from './Metrics';
import { STAT_MEDIAN_MIN_POSTS } from './StatLimits';
import { StatGrain } from './StatGrain';
import { StatMatch } from './StatMatch';
import type { StatPeriod } from './StatPeriod';
import { StatSnapshots, type StatSnapshot } from './StatSnapshot';
import { StatSource } from './StatSource';

export interface Figures {
    readonly metrics: Metrics;
    readonly asOf: Day | null;
    readonly rows: number;
}

export interface PeriodFigures extends Figures {
    readonly period: StatPeriod;
    readonly twice: boolean;
}

export interface WindowFigures {
    readonly streams: number | null;
    readonly followersGained: number | null;
    readonly from: Day;
    readonly to: Day;
    readonly covered: boolean;
}

export interface KindFigures {
    readonly source: StatSource;
    readonly posts: number;
    readonly medianViews: number | null;
    readonly medianShares: number | null;
    readonly medianSaves: number | null;
}

export const WINDOW_DAYS = 28;

const MATCHED: readonly string[] = [StatMatch.Auto, StatMatch.Alias, StatMatch.Manual];

const isMatched = (row: StatSnapshot): boolean => MATCHED.includes(row.match);

const latestDay = (rows: readonly StatSnapshot[]): Day | null =>
    rows.reduce<Day | null>((best, row) => (best === null || row.asOf.isAfter(best) ? row.asOf : best), null);

export class StatFigures {
    private readonly rows: readonly StatSnapshot[];

    constructor(snapshots: readonly StatSnapshot[]) {
        this.rows = StatSnapshots.current(snapshots);
    }

    static sum(rows: readonly StatSnapshot[]): Figures {
        return { metrics: Metrics.sum(rows.map((row) => row.metrics)), asOf: latestDay(rows), rows: rows.length };
    }

    static median(values: readonly number[]): number | null {
        if (values.length < STAT_MEDIAN_MIN_POSTS) {
            return null;
        }
        const sorted = [...values].sort((a, b) => a - b);
        const middle = Math.floor(sorted.length / 2);
        const upper = sorted[middle] ?? 0;
        return sorted.length % 2 === 1 ? upper : Math.floor(((sorted[middle - 1] ?? 0) + upper) / 2);
    }

    current(): readonly StatSnapshot[] {
        return this.rows;
    }

    postRows(): StatSnapshot[] {
        return this.rows.filter((row) => row.grain === StatGrain.Post && isMatched(row) && row.postKey !== null);
    }

    forPost(key: string): StatSnapshot[] {
        return this.postRows().filter((row) => row.postKey === key);
    }

    songRows(songId: Id<'Song'>, songOfPost: (key: string) => Id<'Song'> | null | undefined): StatSnapshot[] {
        return this.rows.filter((row) => {
            if (row.grain !== StatGrain.Post || !isMatched(row)) {
                return false;
            }
            const current = row.postKey === null ? undefined : songOfPost(row.postKey);
            return (current === undefined ? row.songId : current) === songId;
        });
    }

    bySource(rows: readonly StatSnapshot[]): Map<StatSource, StatSnapshot[]> {
        const grouped = new Map<StatSource, StatSnapshot[]>();
        for (const row of rows) {
            grouped.set(row.source, [...(grouped.get(row.source) ?? []), row]);
        }
        return grouped;
    }

    private songTables(): StatSnapshot[] {
        const tables = this.rows.filter((row) => row.grain === StatGrain.SongPeriod);
        const latest = new Map<StatPeriod | null, StatSnapshot>();
        for (const row of tables) {
            const held = latest.get(row.period);
            if (held === undefined || StatSnapshots.isNewer(row, held)) {
                latest.set(row.period, row);
            }
        }
        return tables.filter((row) => row.importId === latest.get(row.period)?.importId);
    }

    spotifySong(songIds: readonly Id<'Song'>[]): PeriodFigures[] {
        const rows = this.songTables().filter(
            (row) => row.grain === StatGrain.SongPeriod && isMatched(row) && row.songId !== null && songIds.includes(row.songId),
        );
        const periods = new Map<StatPeriod, StatSnapshot[]>();
        for (const row of rows) {
            if (row.period !== null) {
                periods.set(row.period, [...(periods.get(row.period) ?? []), row]);
            }
        }
        return [...periods].map(([period, list]) => {
            const perSong = new Map<string, number>();
            for (const row of list) {
                perSong.set(row.songId ?? '', (perSong.get(row.songId ?? '') ?? 0) + 1);
            }
            return { period, ...StatFigures.sum(list), twice: [...perSong.values()].some((count) => count > 1) };
        });
    }

    spotifyLabels(): StatSnapshot[] {
        return this.songTables().filter((row) => row.match !== StatMatch.Ignored);
    }

    window(releaseOn: Day): WindowFigures | null {
        const audience = new Map(
            this.rows
                .filter((row) => row.source === StatSource.Spotify && row.grain === StatGrain.ArtistDay && row.day !== null)
                .map((row) => [row.day?.toString() ?? '', row]),
        );
        if (audience.size === 0) {
            return null;
        }
        const from = releaseOn;
        const to = releaseOn.plus(WINDOW_DAYS - 1);
        const days = Array.from({ length: WINDOW_DAYS }, (_, offset) => audience.get(releaseOn.plus(offset).toString()));
        const streams = days.map((row) => row?.metrics.get('streams') ?? null).filter((value): value is number => value !== null);
        const before = audience.get(releaseOn.plus(-1).toString())?.metrics.get('followers') ?? null;
        const after = audience.get(to.toString())?.metrics.get('followers') ?? null;
        const complete = streams.length === WINDOW_DAYS;
        const covered = complete && before !== null && after !== null;
        return {
            streams: complete ? streams.reduce((total, value) => total + value, 0) : null,
            followersGained: before !== null && after !== null ? after - before : null,
            from,
            to,
            covered,
        };
    }

    byKind<K extends string>(kindOf: (key: string) => K | null): Map<K, KindFigures[]> {
        const grouped = new Map<K, Map<StatSource, StatSnapshot[]>>();
        for (const row of this.postRows()) {
            const kind = kindOf(row.postKey ?? '');
            if (kind === null) {
                continue;
            }
            const sources = grouped.get(kind) ?? new Map<StatSource, StatSnapshot[]>();
            sources.set(row.source, [...(sources.get(row.source) ?? []), row]);
            grouped.set(kind, sources);
        }
        const known = (rows: readonly StatSnapshot[], key: 'views' | 'shares' | 'saves'): number[] =>
            rows.map((row) => row.metrics.get(key)).filter((value): value is number => value !== null);
        return new Map(
            [...grouped].map(([kind, sources]) => [
                kind,
                [...sources].map(([source, rows]) => ({
                    source,
                    posts: rows.length,
                    medianViews: StatFigures.median(known(rows, 'views')),
                    medianShares: StatFigures.median(known(rows, 'shares')),
                    medianSaves: source === StatSource.Instagram ? StatFigures.median(known(rows, 'saves')) : null,
                })),
            ]),
        );
    }
}
