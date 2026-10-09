import type { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';
import type { StatPeriod } from '../../../Domain/Stats/StatPeriod';

export interface ImportStatsFile {
    readonly path: string;
    readonly entry: string | null;
    readonly asOf: Day;
    readonly period: StatPeriod | null;
    readonly songId: Id<'Song'> | null;
}

export interface ImportStats {
    readonly files: readonly ImportStatsFile[];
}
