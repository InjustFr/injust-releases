import type { Day } from '../../Shared/Domain/Day';
import type { Instant } from '../../Shared/Domain/Instant';
import type { StatFormat } from './StatFormat';
import type { StatPeriod } from './StatPeriod';
import type { StatRowData } from './StatRow';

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

    current(snapshots: readonly StatSnapshot[]): StatSnapshot[] {
        const best = new Map<string, StatSnapshot>();
        for (const snapshot of snapshots) {
            const key = StatSnapshots.key(snapshot);
            const held = best.get(key);
            if (held === undefined || StatSnapshots.isNewer(snapshot, held)) {
                best.set(key, snapshot);
            }
        }
        return [...best.values()];
    },
};
