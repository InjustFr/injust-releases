import type { ShootPreviewView } from '../../../../contract/views';
import type { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import { ReleaseViews } from '../../Catalog/ReleaseViews';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';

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
