import type { StatsConnectionView } from '../../../../contract/views';
import type { RefreshStatsHandler } from '../RefreshStats/RefreshStatsHandler';
import type { StatsConnectionViews } from '../StatsConnectionViews';

export class UpdateStatsHandler {
    constructor(
        private readonly refresh: RefreshStatsHandler,
        private readonly views: StatsConnectionViews,
    ) {}

    async handle(): Promise<StatsConnectionView[]> {
        await this.refresh.handle();
        return this.views.all();
    }
}
