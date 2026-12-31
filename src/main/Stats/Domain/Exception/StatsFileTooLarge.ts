import { InvalidStatsFile } from './InvalidStatsFile';

export class StatsFileTooLarge extends InvalidStatsFile {
    constructor(name: string) {
        super('stats.too_large', { name });
    }
}
