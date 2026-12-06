import type { SeriesListView } from '../../../../contract/views';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import { SeriesViews } from '../SeriesViews';

export class ShowSeriesHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly today: Today,
    ) {}

    handle(): SeriesListView {
        return new SeriesViews(new CatalogIndex(this.reader.snapshot()), this.today.date()).list();
    }
}
