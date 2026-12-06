import { InvalidSeries } from './InvalidSeries';

export class SeriesEnded extends InvalidSeries {
    constructor() {
        super('series.ended');
    }
}
