import type { ReleaseDetailView } from '../../../../contract/views';
import type { Id } from '../../../Domain/Shared/Id';
import type { CatalogReader } from '../../CatalogReader';
import type { LinkReader } from '../../Library/LinkReader';
import type { Today } from '../../Today';
import { CatalogIndex } from '../CatalogIndex';
import { ReleaseViews } from '../ReleaseViews';

export class ShowReleaseHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly links: LinkReader,
        private readonly today: Today,
    ) {}

    async handle(id: Id<'Release'>): Promise<ReleaseDetailView> {
        const index = new CatalogIndex(this.reader.snapshot());
        const today = this.today.date();
        const release = index.release(id);
        const probed = [...index.linksAmong(index.linksToProbe([release, ...index.childrenOf(release)])), ...index.releaseLinks(release)];
        const readings = await this.links.read(probed, index.rootMap());
        const missing = new Set([...readings.values()].filter((reading) => !reading.facts.exists).map((reading) => reading.link.id()));
        return new ReleaseViews(index, today, missing, { readings, home: this.links.home }).detail(release);
    }
}
