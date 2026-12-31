import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import { StatsFileTooLarge } from './Exception/StatsFileTooLarge';
import type { StatFormat } from './StatFormat';
import { STATS_ROWS_MAX } from './StatLimits';
import type { StatPeriod } from './StatPeriod';
import type { StatRow } from './StatRow';

export interface StatImportData {
    readonly id: Id<'StatImport'>;
    readonly format: StatFormat;
    readonly fileName: string;
    readonly entryName: string | null;
    readonly sha256: string;
    readonly asOf: Day;
    readonly period: StatPeriod | null;
    readonly songId: Id<'Song'> | null;
    readonly importedAt: Instant;
}

const rowKey = (row: StatRow): string => {
    const data = row.toState();
    return `${data.grain}|${data.externalKey}|${data.day?.toString() ?? ''}`;
};

export class StatImport {
    private constructor(
        private readonly data: StatImportData,
        private readonly list: readonly StatRow[],
    ) {}

    static create(data: StatImportData, rows: readonly StatRow[]): StatImport {
        if (rows.length > STATS_ROWS_MAX) {
            throw new StatsFileTooLarge(data.fileName);
        }
        const seen = new Set<string>();
        const unique = rows.filter((row) => {
            const key = rowKey(row);
            if (seen.has(key)) {
                return false;
            }
            seen.add(key);
            return true;
        });
        return new StatImport(data, unique);
    }

    toState(): StatImportData {
        return this.data;
    }

    id(): Id<'StatImport'> {
        return this.data.id;
    }

    rows(): readonly StatRow[] {
        return this.list;
    }
}
