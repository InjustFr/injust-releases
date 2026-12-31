import { InvalidSeries } from './InvalidSeries';

export class SeriesNameTaken extends InvalidSeries {
    constructor() {
        super('series.name_taken');
    }
}
