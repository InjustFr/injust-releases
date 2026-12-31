import type { ReleasesView } from '../../../../contract/views';
import type { Release } from '../../../Catalog/Domain/Release';
import { ReleaseOrder } from '../../../Catalog/Domain/ReleaseOrder';
import type { Day } from '../../../Shared/Domain/Day';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import type { LinkReader } from '../../../Library/Application/LinkReader';
import type { Today } from '../../../Shared/Application/Today';
import { CatalogIndex } from '../../../Publishing/Application/CatalogIndex';
import { ReleaseViews } from '../ReleaseViews';

function shelfOrder(releases: readonly Release[], today: Day): Release[] {
    const undated = releases.filter((release) => release.releaseOn() === null).sort((a, b) => -ReleaseOrder.byDate(a, b));
    const dated = releases.filter((release) => release.releaseOn() !== null).sort((a, b) => -ReleaseOrder.byDate(a, b));
    return [...undated, ...dated.filter((release) => !release.isOut(today)), ...dated.filter((release) => release.isOut(today))];
}

export class ListReleasesHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly links: LinkReader,
        private readonly today: Today,
    ) {}

    async handle(): Promise<ReleasesView> {
        const index = new CatalogIndex(this.reader.snapshot());
        const today = this.today.date();
        const missing = await this.links.missing(index.linksAmong(index.linksToProbe(index.releases())), index.rootMap());
        const views = new ReleaseViews(index, today, missing);
        return {
            today: today.toString(),
            overdueCount: views.overdueCount(),
            releases: shelfOrder(index.releases(), today).map((release) => views.summary(release)),
        };
    }
}
