import type { RefusedStatFile } from '../StatFormat';
import { InvalidStatsFile } from './InvalidStatsFile';

export class StatsFileNotImported extends InvalidStatsFile {
    constructor(readonly reason: RefusedStatFile) {
        super(`stats.not_imported.${reason}`);
    }
}
