import { InvalidSeries } from './InvalidSeries';

export class SeriesShootSizeOutOfRange extends InvalidSeries {
    constructor() {
        super('series.shoot_size_out_of_range');
    }
}
