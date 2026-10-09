export const METRIC_KEYS = [
    'views',
    'reach',
    'likes',
    'comments',
    'shares',
    'saves',
    'follows',
    'impressions',
    'plays',
    'streams',
    'listeners',
    'monthly_listeners',
    'followers',
    'playlist_adds',
    'watch_hours',
    'subscribers',
    'profile_views',
    'duration_seconds',
] as const;
export type MetricKey = (typeof METRIC_KEYS)[number];

export type MetricValues = Partial<Record<MetricKey, number | null>>;

const isMetricKey = (raw: string): raw is MetricKey => (METRIC_KEYS as readonly string[]).includes(raw);

const valid = (value: unknown): value is number | null =>
    value === null || (typeof value === 'number' && Number.isFinite(value) && value >= 0);

export class Metrics {
    private constructor(private readonly values: ReadonlyMap<MetricKey, number | null>) {}

    static of(values: MetricValues): Metrics {
        const map = new Map<MetricKey, number | null>();
        for (const key of METRIC_KEYS) {
            if (!(key in values)) {
                continue;
            }
            const value = values[key];
            if (value === undefined || !valid(value)) {
                throw new RangeError(`Not a metric value for ${key}: ${String(value)}`);
            }
            map.set(key, value);
        }
        return new Metrics(map);
    }

    static empty(): Metrics {
        return new Metrics(new Map());
    }

    static fromJson(json: string): Metrics {
        const parsed: unknown = JSON.parse(json);
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
            throw new RangeError('Metrics must be a JSON object.');
        }
        const values: MetricValues = {};
        for (const [key, value] of Object.entries(parsed)) {
            if (isMetricKey(key)) {
                if (!valid(value)) {
                    throw new RangeError(`Not a metric value for ${key}`);
                }
                values[key] = value;
            }
        }
        return Metrics.of(values);
    }

    static sum(list: readonly Metrics[]): Metrics {
        const values: MetricValues = {};
        for (const key of METRIC_KEYS) {
            const present = list.filter((metrics) => metrics.has(key));
            if (present.length === 0) {
                continue;
            }
            const known = present.map((metrics) => metrics.get(key)).filter((value): value is number => typeof value === 'number');
            values[key] = known.length === 0 ? null : Math.round(known.reduce((total, value) => total + value, 0) * 10_000) / 10_000;
        }
        return Metrics.of(values);
    }

    has(key: MetricKey): boolean {
        return this.values.has(key);
    }

    get(key: MetricKey): number | null {
        return this.values.get(key) ?? null;
    }

    isEmpty(): boolean {
        return this.values.size === 0;
    }

    without(keys: readonly MetricKey[]): Metrics {
        return new Metrics(new Map([...this.values].filter(([key]) => !keys.includes(key))));
    }

    unknownWhenZero(keys: readonly MetricKey[]): Metrics {
        return new Metrics(new Map([...this.values].map(([key, value]) => [key, keys.includes(key) && value === 0 ? null : value])));
    }

    toRecord(): MetricValues {
        return Object.fromEntries(this.values);
    }

    toJson(): string {
        return JSON.stringify(this.toRecord());
    }

    equals(other: Metrics): boolean {
        return this.toJson() === other.toJson();
    }
}
