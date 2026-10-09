import type { StatAlias } from '../../Domain/Stats/StatAlias';
import type { StatImportSummary } from '../../Domain/Stats/StatsRepository';
import type { StatSnapshot } from '../../Domain/Stats/StatSnapshot';

export interface StatsReader {
    imports(): StatImportSummary[];
    snapshots(): StatSnapshot[];
    aliases(): StatAlias[];
}
