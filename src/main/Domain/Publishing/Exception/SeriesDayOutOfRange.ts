import { InvalidSeries } from './InvalidSeries';

export class SeriesDayOutOfRange extends InvalidSeries {
    constructor() {
        super('series.day_out_of_range');
    }
}
