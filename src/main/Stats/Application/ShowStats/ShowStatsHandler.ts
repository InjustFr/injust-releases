import { StatSnapshots } from '../../Domain/StatSnapshot';
import type { StatsConnectionView, StatsView } from '../../../../contract/views';
import { CatalogIndex } from '../../../Publishing/Application/CatalogIndex';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import { PublishingViews } from '../../../Publishing/Application/PublishingViews';
import type { Today } from '../../../Shared/Application/Today';
import { ResultsViews } from '../ResultsViews';
import type { StatsReader } from '../StatsReader';
import { StatsViews } from '../StatsViews';

export class ShowStatsHandler {
    constructor(
        private readonly catalog: CatalogReader,
        private readonly stats: StatsReader,
        private readonly today: Today,
        private readonly connections: () => StatsConnectionView[],
    ) {}

    handle(): StatsView {
        const today = this.today.date();
        const index = new CatalogIndex(this.catalog.snapshot());
        const publishing = new PublishingViews(index, today);
        const snapshots = this.stats.snapshots();
        const results = new ResultsViews(index, today, snapshots, publishing);
        return new StatsViews(index, today, results, publishing).page(
            this.stats.imports(),
            StatSnapshots.fetchedSources(snapshots),
            this.connections(),
        );
    }
}
