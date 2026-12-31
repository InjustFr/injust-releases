import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import { Engagement, type Rate, type Total } from './Engagement';
import { Metrics, type MetricKey } from './Metrics';
import { STAT_MEDIAN_MIN_POSTS, STAT_MONTHS_SHOWN } from './StatLimits';
import { StatGrain } from './StatGrain';
import { StatMatch } from './StatMatch';
import type { StatPeriod } from './StatPeriod';
import { StatSnapshots, type StatSnapshot } from './StatSnapshot';
import { STAT_SOURCES, StatSource } from './StatSource';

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

export interface Median {
    readonly median: number | null;
    readonly videos: number;
}

export interface Summary {
    readonly videos: number;
    readonly views: Median;
    readonly engagement: Rate;
    readonly sharesPer100: Rate | null;
}

export interface GroupFigures<K> extends Summary {
    readonly key: K;
    readonly source: StatSource;
    readonly asOf: Day;
    readonly best: StatSnapshot | null;
    readonly recent: Median;
    readonly previous: Median;
}

export interface Overview {
    readonly source: StatSource;
    readonly asOf: Day;
    readonly now: Summary;
    readonly previous: Summary;
}

export interface MonthFigures {
    readonly month: string;
    readonly videos: number;
    readonly median: number | null;
    readonly views: readonly number[];
}

export interface SourceMonths {
    readonly source: StatSource;
    readonly asOf: Day;
    readonly months: readonly MonthFigures[];
}

export interface Combined {
    readonly videos: number;
    readonly views: Total;
    readonly median: number | null;
    readonly interactions: Total;
    readonly engagement: Rate;
}

export interface SourceAsOf {
    readonly source: StatSource;
    readonly asOf: Day;
}

export interface AllOverview {
    readonly platforms: readonly SourceAsOf[];
    readonly now: Combined;
    readonly previous: Combined;
}

export interface AllMonth {
    readonly month: string;
    readonly total: Combined;
    readonly parts: readonly (Combined & { readonly source: StatSource })[];
}

export interface AudienceDay {
    readonly day: Day;
    readonly streams: number | null;
    readonly monthlyListeners: number | null;
    readonly followers: number | null;
}

export interface Change {
    readonly now: number | null;
    readonly previous: number | null;
}

export interface AudienceOverview {
    readonly asOf: Day;
    readonly streams: Change & { readonly nowDays: number; readonly previousDays: number };
    readonly monthlyListeners: Change;
    readonly followers: Change;
}

export const WINDOW_DAYS = 28;

const MATCHED: readonly string[] = [StatMatch.Auto, StatMatch.Alias, StatMatch.Manual];

const isMatched = (row: StatSnapshot): boolean => MATCHED.includes(row.match);

const latestDay = (rows: readonly StatSnapshot[]): Day | null =>
    rows.reduce<Day | null>((best, row) => (best === null || row.asOf.isAfter(best) ? row.asOf : best), null);

const knownViews = (rows: readonly StatSnapshot[]): number[] =>
    rows.map((row) => row.metrics.get('views')).filter((value): value is number => value !== null);

const postedWithin = (rows: readonly StatSnapshot[], last: Day): StatSnapshot[] => {
    const first = last.plus(1 - WINDOW_DAYS);
    return rows.filter((row) => row.day !== null && !row.day.isBefore(first) && !row.day.isAfter(last));
};

const monthIndex = (day: Day): number => {
    const [year = 0, month = 0] = day.toString().split('-').map(Number);
    return year * 12 + month - 1;
};

const monthOf = (index: number): string => `${String(Math.floor(index / 12))}-${String((index % 12) + 1).padStart(2, '0')}`;

const postedByMonth = (rows: readonly StatSnapshot[]): { month: number; row: StatSnapshot }[] =>
    rows.flatMap((row) => (row.day === null ? [] : [{ month: monthIndex(row.day), row }]));

const monthsShown = (posted: readonly { month: number }[], asOf: Day): number[] => {
    const end = monthIndex(asOf);
    const start = Math.max(end - STAT_MONTHS_SHOWN + 1, Math.min(...posted.map((entry) => entry.month)));
    return !Number.isFinite(start) || start > end ? [] : Array.from({ length: end - start + 1 }, (_, offset) => start + offset);
};

const bestOf = (rows: readonly StatSnapshot[]): StatSnapshot | null =>
    rows.reduce<StatSnapshot | null>((best, row) => {
        const views = row.metrics.get('views');
        if (views === null) {
            return best;
        }
        const held = best?.metrics.get('views') ?? -1;
        const later = row.day !== null && best?.day !== null && best?.day !== undefined && row.day.isAfter(best.day);
        return views > held || (views === held && later) ? row : best;
    }, null);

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

    static viewsMedian(rows: readonly StatSnapshot[]): Median {
        const views = knownViews(rows);
        return { median: StatFigures.median(views), videos: views.length };
    }

    static summary(source: StatSource, rows: readonly StatSnapshot[]): Summary {
        return {
            videos: rows.length,
            views: StatFigures.viewsMedian(rows),
            engagement: Engagement.of(rows),
            sharesPer100: source === StatSource.Instagram ? Engagement.sharesPer100(rows) : null,
        };
    }

    static combined(rows: readonly StatSnapshot[]): Combined {
        const views = knownViews(rows);
        return {
            videos: rows.length,
            views: { total: views.length === 0 ? null : views.reduce((total, value) => total + value, 0), videos: views.length },
            median: StatFigures.median(views),
            interactions: Engagement.interactions(rows),
            engagement: Engagement.pooled(rows),
        };
    }

    static songOf(row: StatSnapshot, songOfPost: (key: string) => Id<'Song'> | null | undefined): Id<'Song'> | null {
        const current = row.postKey === null ? undefined : songOfPost(row.postKey);
        return current === undefined ? row.songId : current;
    }

    current(): readonly StatSnapshot[] {
        return this.rows;
    }

    postRows(): StatSnapshot[] {
        return this.rows.filter((row) => row.grain === StatGrain.Post && isMatched(row) && row.postKey !== null);
    }

    videos(): StatSnapshot[] {
        return this.rows.filter((row) => row.grain === StatGrain.Post && row.isVideo && (isMatched(row) || row.match === StatMatch.None));
    }

    matchedVideos(): StatSnapshot[] {
        return this.videos().filter(isMatched);
    }

    forPost(key: string): StatSnapshot[] {
        return this.postRows().filter((row) => row.postKey === key);
    }

    songRows(songId: Id<'Song'>, songOfPost: (key: string) => Id<'Song'> | null | undefined): StatSnapshot[] {
        return this.rows.filter((row) => row.grain === StatGrain.Post && isMatched(row) && StatFigures.songOf(row, songOfPost) === songId);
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
        const audience = this.audienceByDay();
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

    audience(): { asOf: Day; days: AudienceDay[] } | null {
        const rows = [...this.audienceByDay().values()];
        const asOf = latestDay(rows);
        if (asOf === null) {
            return null;
        }
        const days = rows
            .flatMap((row) =>
                row.day === null
                    ? []
                    : [
                          {
                              day: row.day,
                              streams: row.metrics.get('streams'),
                              monthlyListeners: row.metrics.get('monthly_listeners'),
                              followers: row.metrics.get('followers'),
                          },
                      ],
            )
            .sort((a, b) => a.day.epochDays() - b.day.epochDays());
        return { asOf, days };
    }

    audienceOverview(): AudienceOverview | null {
        const byDay = this.audienceByDay();
        const asOf = latestDay([...byDay.values()]);
        if (asOf === null) {
            return null;
        }
        const value = (day: Day, key: MetricKey): number | null => byDay.get(day.toString())?.metrics.get(key) ?? null;
        const streams = (last: Day): { total: number | null; days: number } => {
            const known = Array.from({ length: WINDOW_DAYS }, (_, offset) => value(last.plus(-offset), 'streams')).filter(
                (entry): entry is number => entry !== null,
            );
            return {
                total: known.length === WINDOW_DAYS ? known.reduce((total, entry) => total + entry, 0) : null,
                days: known.length,
            };
        };
        const latest = (key: MetricKey): Change => {
            for (let offset = 0; offset < WINDOW_DAYS; offset += 1) {
                const day = asOf.plus(-offset);
                const now = value(day, key);
                if (now !== null) {
                    return { now, previous: value(day.plus(-WINDOW_DAYS), key) };
                }
            }
            return { now: null, previous: null };
        };
        const now = streams(asOf);
        const previous = streams(asOf.plus(-WINDOW_DAYS));
        return {
            asOf,
            streams: { now: now.total, previous: previous.total, nowDays: now.days, previousDays: previous.days },
            monthlyListeners: latest('monthly_listeners'),
            followers: latest('followers'),
        };
    }

    overview(): Overview[] {
        return this.videosBySource().map(([source, rows, asOf]) => ({
            source,
            asOf,
            now: StatFigures.summary(source, postedWithin(rows, asOf)),
            previous: StatFigures.summary(source, postedWithin(rows, asOf.plus(-WINDOW_DAYS))),
        }));
    }

    months(): SourceMonths[] {
        return this.videosBySource().flatMap(([source, rows, asOf]) => {
            const posted = postedByMonth(rows);
            const months = monthsShown(posted, asOf).map((index) => {
                const views = knownViews(posted.filter((entry) => entry.month === index).map((entry) => entry.row));
                const median = StatFigures.median(views);
                return { month: monthOf(index), videos: views.length, median, views: median === null ? views : [] };
            });
            return months.length === 0 ? [] : [{ source, asOf, months }];
        });
    }

    allOverview(): AllOverview | null {
        const sources = this.videosBySource();
        if (sources.length === 0) {
            return null;
        }
        const now = sources.flatMap(([, rows, asOf]) => postedWithin(rows, asOf));
        const previous = sources.flatMap(([, rows, asOf]) => postedWithin(rows, asOf.plus(-WINDOW_DAYS)));
        return {
            platforms: sources.map(([source, , asOf]) => ({ source, asOf })),
            now: StatFigures.combined(now),
            previous: StatFigures.combined(previous),
        };
    }

    allMonths(): AllMonth[] {
        const sources = this.videosBySource();
        const rows = sources.flatMap(([, list]) => list);
        const asOf = latestDay(rows);
        if (asOf === null) {
            return [];
        }
        const posted = postedByMonth(rows);
        return monthsShown(posted, asOf).map((index) => {
            const month = posted.filter((entry) => entry.month === index).map((entry) => entry.row);
            return {
                month: monthOf(index),
                total: StatFigures.combined(month),
                parts: sources.map(([source]) => ({ source, ...StatFigures.combined(month.filter((row) => row.source === source)) })),
            };
        });
    }

    groups<K>(keyOf: (row: StatSnapshot) => K | undefined): GroupFigures<K>[] {
        return this.videosBySource().flatMap(([source, rows, asOf]) => {
            const grouped = new Map<K, StatSnapshot[]>();
            for (const row of rows.filter(isMatched)) {
                const key = keyOf(row);
                if (key !== undefined) {
                    const list = grouped.get(key) ?? [];
                    list.push(row);
                    grouped.set(key, list);
                }
            }
            return [...grouped].map(([key, list]) => ({
                key,
                source,
                asOf,
                ...StatFigures.summary(source, list),
                best: bestOf(list),
                recent: StatFigures.viewsMedian(postedWithin(list, asOf)),
                previous: StatFigures.viewsMedian(postedWithin(list, asOf.plus(-WINDOW_DAYS))),
            }));
        });
    }

    private videosBySource(): [StatSource, StatSnapshot[], Day][] {
        const grouped = this.bySource(this.videos());
        return STAT_SOURCES.flatMap((source): [StatSource, StatSnapshot[], Day][] => {
            const rows = grouped.get(source) ?? [];
            const asOf = latestDay(rows);
            return asOf === null ? [] : [[source, rows, asOf]];
        });
    }

    private audienceByDay(): Map<string, StatSnapshot> {
        return new Map(
            this.rows
                .filter((row) => row.source === StatSource.Spotify && row.grain === StatGrain.ArtistDay && row.day !== null)
                .map((row) => [row.day?.toString() ?? '', row]),
        );
    }
}
