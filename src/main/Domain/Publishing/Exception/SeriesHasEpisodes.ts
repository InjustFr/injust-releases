import { InvalidSeries } from './InvalidSeries';

export class SeriesHasEpisodes extends InvalidSeries {
    constructor() {
        super('series.has_episodes');
    }
}
