import { InvalidSeries } from './InvalidSeries';

export class SeriesCadenceOutOfRange extends InvalidSeries {
    constructor() {
        super('series.cadence_out_of_range');
    }
}
