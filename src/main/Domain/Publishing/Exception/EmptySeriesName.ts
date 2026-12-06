import { InvalidSeries } from './InvalidSeries';

export class EmptySeriesName extends InvalidSeries {
    constructor() {
        super('series.name_empty');
    }
}
