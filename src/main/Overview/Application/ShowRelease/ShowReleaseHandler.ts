import type { ReleaseDetailView } from '../../../../contract/views';
import { ReleaseChecks } from '../../../Planning/Domain/Check/ReleaseChecks';
import type { Id } from '../../../Shared/Domain/Id';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import type { ShowReleaseSheetHandler } from '../../../Distribution/Application/ShowReleaseSheet/ShowReleaseSheetHandler';
import type { LinkReader } from '../../../Library/Application/LinkReader';
import { PublishingViews } from '../../../Publishing/Application/PublishingViews';
import { ResultsViews } from '../../../Stats/Application/ResultsViews';
import type { StatsReader } from '../../../Stats/Application/StatsReader';
import type { Today } from '../../../Shared/Application/Today';
import { CatalogIndex } from '../../../Publishing/Application/CatalogIndex';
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
