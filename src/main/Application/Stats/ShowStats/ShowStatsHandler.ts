import type { StatsView } from '../../../../contract/views';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import { PublishingViews } from '../../Publishing/PublishingViews';
import type { Today } from '../../Today';
import { ResultsViews } from '../ResultsViews';
import type { StatsReader } from '../StatsReader';
import { StatsViews } from '../StatsViews';

export class ShowStatsHandler {
    constructor(
        private readonly catalog: CatalogReader,
        private readonly stats: StatsReader,
        private readonly today: Today,
    ) {}

    handle(): StatsView {
        const today = this.today.date();
        const index = new CatalogIndex(this.catalog.snapshot());
        const publishing = new PublishingViews(index, today);
        const results = new ResultsViews(index, today, this.stats.snapshots(), publishing);
        return new StatsViews(index, today, results, publishing).page(this.stats.imports());
    }
}
