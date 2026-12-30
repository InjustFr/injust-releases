import type { SeriesEpisodesView } from '../../../../contract/views';
import { CatalogIndex } from '../CatalogIndex';
import type { CatalogReader } from '../CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import { SeriesViews } from '../SeriesViews';
import type { ShowSeriesEpisodes } from './ShowSeriesEpisodes';

export class ShowSeriesEpisodesHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly today: Today,
    ) {}

    handle(query: ShowSeriesEpisodes): SeriesEpisodesView {
        return new SeriesViews(new CatalogIndex(this.reader.snapshot()), this.today.date()).episodes(query.seriesId);
    }
}
