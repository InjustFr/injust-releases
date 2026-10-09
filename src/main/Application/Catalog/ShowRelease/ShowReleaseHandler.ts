import type { ReleaseDetailView } from '../../../../contract/views';
import { ReleaseChecks } from '../../../Domain/Catalog/Check/ReleaseChecks';
import type { Id } from '../../../Domain/Shared/Id';
import type { CatalogReader } from '../../CatalogReader';
import type { ShowReleaseSheetHandler } from '../../Distribution/ShowReleaseSheet/ShowReleaseSheetHandler';
import type { LinkReader } from '../../Library/LinkReader';
import { PublishingViews } from '../../Publishing/PublishingViews';
import { ResultsViews } from '../../Stats/ResultsViews';
import type { StatsReader } from '../../Stats/StatsReader';
import type { Today } from '../../Today';
import { CatalogIndex } from '../CatalogIndex';
import { ReleaseViews } from '../ReleaseViews';

export class ShowReleaseHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly links: LinkReader,
        private readonly today: Today,
        private readonly stats: StatsReader,
        private readonly sheets: ShowReleaseSheetHandler,
    ) {}

    async handle(id: Id<'Release'>): Promise<ReleaseDetailView> {
        const index = new CatalogIndex(this.reader.snapshot());
        const today = this.today.date();
        const release = index.release(id);
        const probed = [...index.linksAmong(index.linksToProbe([release, ...index.childrenOf(release)])), ...index.releaseLinks(release)];
        const readings = await this.links.read(probed, index.rootMap());
        const missing = new Set([...readings.values()].filter((reading) => !reading.facts.exists).map((reading) => reading.link.id()));
        const results = new ResultsViews(index, today, this.stats.snapshots(), new PublishingViews(index, today));
        const view = new ReleaseViews(index, today, missing, { readings, home: this.links.home }, ReleaseChecks.standard(), (candidate) =>
            results.release(candidate),
        ).detail(release);
        return { ...view, sheet: (await this.sheets.sheetIn(index, release, today)).counts() };
    }
}
