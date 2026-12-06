import { InvalidSeries } from './InvalidSeries';

export class SeriesWithoutCadence extends InvalidSeries {
    constructor() {
        super('series.no_cadence');
    }
}
