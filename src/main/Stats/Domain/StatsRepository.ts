import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import type { StatAlias } from './StatAlias';
import type { StatFormat } from './StatFormat';
import type { StatImport } from './StatImport';
import type { StatMatch } from './StatMatch';
import type { StatPeriod } from './StatPeriod';
import type { StatRow } from './StatRow';
import type { StatSnapshot } from './StatSnapshot';
import type { StatSource } from './StatSource';

export interface StatImportSummary {
    readonly id: Id<'StatImport'>;
    readonly format: StatFormat;
    readonly fileName: string;
    readonly entryName: string | null;
    readonly sha256: string;
    readonly asOf: Day;
    readonly period: StatPeriod | null;
    readonly songId: Id<'Song'> | null;
    readonly rowCount: number;
    readonly importedAt: Instant;
}

export interface StatsRepository {
    imports(): StatImportSummary[];
    snapshots(): StatSnapshot[];
    aliases(): StatAlias[];
    add(statImport: StatImport): void;
    removeImports(ids: readonly Id<'StatImport'>[]): void;
    hasImport(id: Id<'StatImport'>): boolean;
    row(id: Id<'StatRow'>): StatRow;
    rowsWithKey(source: StatSource, externalKey: string): StatRow[];
    rowsMatched(match: StatMatch): StatRow[];
    rowsWithPost(source: StatSource, postKey: string): StatRow[];
    saveRow(row: StatRow): void;
    alias(source: StatSource, externalKey: string): StatAlias | null;
    saveAlias(alias: StatAlias): void;
    removeAlias(source: StatSource, externalKey: string): void;
}
