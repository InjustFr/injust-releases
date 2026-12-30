import type { PublishingView } from '../../../../contract/views';
import { CatalogIndex } from '../CatalogIndex';
import { ReleaseViews } from '../../../Overview/Application/ReleaseViews';
import type { CatalogReader } from '../CatalogReader';
import type { Today } from '../../../Shared/Application/Today';

export class ShowPublishingHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly today: Today,
    ) {}

    handle(): PublishingView {
        const index = new CatalogIndex(this.reader.snapshot());
        const releases = new ReleaseViews(index, this.today.date(), new Set());
        return releases.publishing().page(releases);
    }
}
