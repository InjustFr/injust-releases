import type { Day } from '../../Shared/Domain/Day';
import type { Instant } from '../../Shared/Domain/Instant';
import { StatFormats, type StatFormat } from './StatFormat';
import { StatGrain } from './StatGrain';
import type { StatPeriod } from './StatPeriod';
import type { StatRowData } from './StatRow';
import type { StatSource } from './StatSource';

export interface StatSnapshot extends StatRowData {
    readonly format: StatFormat;
    readonly asOf: Day;
    readonly period: StatPeriod | null;
    readonly importedAt: Instant;
}

export const StatSnapshots = {
    key(snapshot: Pick<StatSnapshot, 'source' | 'grain' | 'externalKey' | 'day' | 'period'>): string {
        return [snapshot.source, snapshot.grain, snapshot.externalKey, snapshot.day?.toString() ?? '', snapshot.period ?? ''].join('|');
    },

    isNewer(a: StatSnapshot, b: StatSnapshot): boolean {
        if (!a.asOf.equals(b.asOf)) {
            return a.asOf.isAfter(b.asOf);
        }
        if (!a.importedAt.equals(b.importedAt)) {
            return b.importedAt.isBefore(a.importedAt);
        }
        return a.importId > b.importId;
    },

    fetchedSources(snapshots: readonly StatSnapshot[]): ReadonlySet<StatSource> {
        return new Set(snapshots.filter((entry) => StatFormats.isFetched(entry.format) && entry.isVideo).map((entry) => entry.source));
    },

    setAside(format: StatFormat, fetched: ReadonlySet<StatSource>): boolean {
        return (
            !StatFormats.isFetched(format) && StatFormats.grainOf(format) === StatGrain.Post && fetched.has(StatFormats.sourceOf(format))
        );
    },

    counting(snapshots: readonly StatSnapshot[]): readonly StatSnapshot[] {
        const fetched = StatSnapshots.fetchedSources(snapshots);
        return fetched.size === 0 ? snapshots : snapshots.filter((entry) => !StatSnapshots.setAside(entry.format, fetched));
    },

    current(snapshots: readonly StatSnapshot[]): StatSnapshot[] {
        const best = new Map<string, StatSnapshot>();
        for (const snapshot of StatSnapshots.counting(snapshots)) {
            const key = StatSnapshots.key(snapshot);
            const held = best.get(key);
            if (held === undefined || StatSnapshots.isNewer(snapshot, held)) {
                best.set(key, snapshot);
            }
        }
        return [...best.values()];
    },
};
