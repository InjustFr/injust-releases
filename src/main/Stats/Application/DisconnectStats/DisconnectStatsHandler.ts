import type { StatsConnectionView } from '../../../../contract/views';
import type { StatsConnectionRepository } from '../../Domain/StatsConnectionRepository';
import { StatSource } from '../../Domain/StatSource';
import type { RefreshStatsHandler } from '../RefreshStats/RefreshStatsHandler';
import type { StatsConnectionViews } from '../StatsConnectionViews';

export class DisconnectStatsHandler {
    constructor(
        private readonly connections: StatsConnectionRepository,
        private readonly refresh: RefreshStatsHandler,
        private readonly views: StatsConnectionViews,
    ) {}

    handle(): StatsConnectionView[] {
        this.connections.remove(StatSource.Instagram);
        this.refresh.cancel();
        this.refresh.notify();
        return this.views.all();
    }
}
