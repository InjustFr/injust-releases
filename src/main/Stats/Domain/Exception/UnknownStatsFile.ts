import { InvalidStatsFile } from './InvalidStatsFile';

export class UnknownStatsFile extends InvalidStatsFile {
    constructor(columns: readonly string[]) {
        super('stats.unknown_file', { columns: columns.join(', ') });
    }
}
