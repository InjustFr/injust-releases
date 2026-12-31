import { InvalidStatsFile } from './InvalidStatsFile';

export class AmbiguousStatDates extends InvalidStatsFile {
    constructor(name: string) {
        super('stats.ambiguous_dates', { name });
    }
}
