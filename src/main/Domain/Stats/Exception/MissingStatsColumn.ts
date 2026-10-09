import { InvalidStatsFile } from './InvalidStatsFile';

export class MissingStatsColumn extends InvalidStatsFile {
    constructor(column: string) {
        super('stats.missing_column', { column });
    }
}
