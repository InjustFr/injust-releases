import type {
    DayString,
    PlatformFiguresView,
    StatImportView,
    StatMetricKey,
    StatMetricsView,
    StatPeriod,
    StatSource,
} from '../../../../contract/views';

export const STAT_SOURCES: readonly StatSource[] = ['spotify', 'instagram', 'tiktok', 'youtube_shorts'];

export const STAT_PERIODS: readonly StatPeriod[] = ['7day', '28day', '12months', 'all', 'unknown'];

export const SOCIAL_METRICS: Readonly<Record<StatSource, readonly StatMetricKey[]>> = {
    spotify: ['streams', 'listeners', 'saves'],
    instagram: ['views', 'shares', 'saves', 'follows'],
    tiktok: ['views', 'shares'],
    youtube_shorts: ['views', 'subscribers'],
};

export const SPOTIFY_METRICS: readonly StatMetricKey[] = ['streams', 'listeners', 'saves'];

export interface Figure {
    key: StatMetricKey;
    value: number;
}

export function figuresOf(metrics: StatMetricsView, keys: readonly StatMetricKey[]): Figure[] {
    return keys.flatMap((key) => {
        const value = metrics[key];
        return value === undefined || value === null ? [] : [{ key, value }];
    });
}

export const isSocial = (source: StatSource): boolean => source !== 'spotify';

export function latestBySource(imports: readonly Pick<StatImportView, 'source' | 'asOf'>[]): Map<StatSource, DayString> {
    const latest = new Map<StatSource, DayString>();
    for (const entry of imports) {
        const known = latest.get(entry.source);
        if (known === undefined || entry.asOf > known) {
            latest.set(entry.source, entry.asOf);
        }
    }
    return latest;
}

export interface Coverage {
    known: { source: StatSource; day: DayString }[];
    missing: StatSource[];
}

export function coverageOf(imports: readonly Pick<StatImportView, 'source' | 'asOf'>[]): Coverage {
    const latest = latestBySource(imports);
    return {
        known: STAT_SOURCES.flatMap((source) => {
            const day = latest.get(source);
            return day === undefined ? [] : [{ source, day }];
        }),
        missing: STAT_SOURCES.filter((source) => !latest.has(source)),
    };
}

export function socialPlatforms(platforms: readonly PlatformFiguresView[]): PlatformFiguresView[] {
    return platforms.filter((platform) => isSocial(platform.source));
}
