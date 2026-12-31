import { InvalidStatsFile } from './InvalidStatsFile';

export class StatsSongNeeded extends InvalidStatsFile {
    constructor(name: string) {
        super('stats.song_needed', { name });
    }
}
