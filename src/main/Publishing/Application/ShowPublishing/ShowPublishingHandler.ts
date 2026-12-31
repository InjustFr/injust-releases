import type { PublishingView } from '../../../../contract/views';
import { CatalogIndex } from '../CatalogIndex';
import { PublishingViews } from '../PublishingViews';
import { ReleaseReadings } from '../ReleaseReadings';
import type { CatalogReader } from '../CatalogReader';
import type { Today } from '../../../Shared/Application/Today';

export class ShowPublishingHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly today: Today,
    ) {}

    handle(): PublishingView {
        const index = new CatalogIndex(this.reader.snapshot());
        const today = this.today.date();
        return new PublishingViews(index, today).page(new ReleaseReadings(index, today));
    }
}
