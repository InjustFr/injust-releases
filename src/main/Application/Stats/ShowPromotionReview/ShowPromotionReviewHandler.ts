import type { PromotionReviewView } from '../../../../contract/views';
import type { Id } from '../../../Domain/Shared/Id';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import { PublishingViews } from '../../Publishing/PublishingViews';
import type { Today } from '../../Today';
import { ResultsViews } from '../ResultsViews';
import type { StatsReader } from '../StatsReader';

export class ShowPromotionReviewHandler {
    constructor(
        private readonly catalog: CatalogReader,
        private readonly stats: StatsReader,
        private readonly today: Today,
    ) {}

    handle(releaseId: Id<'Release'>): PromotionReviewView {
        const today = this.today.date();
        const index = new CatalogIndex(this.catalog.snapshot());
        const release = index.release(releaseId);
        const publishing = new PublishingViews(index, today);
        return new ResultsViews(index, today, this.stats.snapshots(), publishing).review(release);
    }
}
