import type { ReleaseDetailView } from '../../../../contract/views';
import type { Id } from '../../../Domain/Shared/Id';
import type { CatalogReader } from '../../CatalogReader';
import type { MissingLinks } from '../../Library/MissingLinks';
import type { Today } from '../../Today';
import { CatalogIndex } from '../CatalogIndex';
import { ReleaseViews } from '../ReleaseViews';

export class ShowReleaseHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly missing: MissingLinks,
        private readonly today: Today,
    ) {}

    async handle(id: Id<'Release'>): Promise<ReleaseDetailView> {
        const index = new CatalogIndex(this.reader.snapshot());
        const today = this.today.date();
        const release = index.release(id);
        const missing = await this.missing.among(index.linksToProbe([release, ...index.childrenOf(release)]));
        return new ReleaseViews(index, today, missing).detail(release);
    }
}
