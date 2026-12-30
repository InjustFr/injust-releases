import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';
import type { StatPeriod } from '../../Domain/StatPeriod';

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
