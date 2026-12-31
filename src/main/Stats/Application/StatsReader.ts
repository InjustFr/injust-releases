import type { StatAlias } from '../Domain/StatAlias';
import type { StatImportSummary } from '../Domain/StatsRepository';
import type { StatSnapshot } from '../Domain/StatSnapshot';

export interface StatsReader {
    imports(): StatImportSummary[];
    snapshots(): StatSnapshot[];
    aliases(): StatAlias[];
}
