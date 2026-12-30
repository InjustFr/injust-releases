import type { ShootPreviewView } from '../../../../contract/views';
import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';
import { CatalogIndex } from '../CatalogIndex';
import { ReleaseViews } from '../../../Overview/Application/ReleaseViews';
import type { CatalogReader } from '../CatalogReader';
import type { Today } from '../../../Shared/Application/Today';

export class PreviewShootHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly today: Today,
    ) {}

    handle(day: Day, seriesId: Id<'Series'> | null): ShootPreviewView {
        const index = new CatalogIndex(this.reader.snapshot());
        return new ReleaseViews(index, this.today.date(), new Set()).publishing().shootPreview(day, seriesId);
    }
}
