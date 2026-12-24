import type { MetricKey } from './Metrics';
import type { StatSnapshot } from './StatSnapshot';
import { StatSource } from './StatSource';

export interface Rate {
    readonly rate: number | null;
    readonly videos: number;
}

export interface Total {
    readonly total: number | null;
    readonly videos: number;
}

type Terms = readonly [actions: number, base: number];

const sumOf = (row: StatSnapshot, keys: readonly MetricKey[]): number | null =>
    keys.reduce<number | null>((total, key) => {
        const value = row.metrics.get(key);
        return total === null || value === null ? null : total + value;
    }, 0);

const ACTIONS: Readonly<Partial<Record<StatSource, readonly MetricKey[]>>> = {
    [StatSource.Instagram]: ['comments', 'shares', 'saves'],
    [StatSource.TikTok]: ['likes', 'comments', 'shares'],
};

const actionsOf = (row: StatSnapshot): number | null => {
    const keys = ACTIONS[row.source];
    return keys === undefined ? null : sumOf(row, keys);
};

function engagementTerms(row: StatSnapshot): Terms | null {
    const views = row.metrics.get('views');
    if (views === null) {
        return null;
    }
    if (row.source === StatSource.YoutubeShorts) {
        const hours = row.metrics.get('watch_hours');
        const duration = row.metrics.get('duration_seconds');
        return hours === null || duration === null ? null : [hours * 3600, views * duration];
    }
    const actions = actionsOf(row);
    return actions === null ? null : [actions, views];
}

function ratio(rows: readonly StatSnapshot[], termsOf: (row: StatSnapshot) => Terms | null): Rate {
    const terms = rows.map(termsOf).filter((entry): entry is Terms => entry !== null);
    const actions = terms.reduce((total, entry) => total + entry[0], 0);
    const base = terms.reduce((total, entry) => total + entry[1], 0);
    return { rate: base === 0 ? null : actions / base, videos: terms.length };
}

export const Engagement = {
    of(rows: readonly StatSnapshot[]): Rate {
        return ratio(rows, engagementTerms);
    },

    pooled(rows: readonly StatSnapshot[]): Rate {
        return ratio(
            rows.filter((row) => row.source in ACTIONS),
            engagementTerms,
        );
    },

    interactions(rows: readonly StatSnapshot[]): Total {
        const known = rows.map(actionsOf).filter((value): value is number => value !== null);
        return { total: known.length === 0 ? null : known.reduce((total, value) => total + value, 0), videos: known.length };
    },

    sharesPer100(rows: readonly StatSnapshot[]): Rate {
        return ratio(rows, (row) => {
            const shares = row.metrics.get('shares');
            const views = row.metrics.get('views');
            return shares === null || views === null ? null : [shares * 100, views];
        });
    },
};
