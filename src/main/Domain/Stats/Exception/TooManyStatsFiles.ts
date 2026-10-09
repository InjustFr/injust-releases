import { InvalidStatsFile } from './InvalidStatsFile';

export class TooManyStatsFiles extends InvalidStatsFile {
    constructor(max: number) {
        super('stats.too_many_files', { max });
    }
}
