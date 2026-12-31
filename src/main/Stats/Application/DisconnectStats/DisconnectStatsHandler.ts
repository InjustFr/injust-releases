import type { SignInPlatform, StatsConnectionView } from '../../../../contract/views';
import type { StatsConnectionRepository } from '../../Domain/StatsConnectionRepository';
import { StatSource } from '../../Domain/StatSource';
import type { RefreshStatsHandler } from '../RefreshStats/RefreshStatsHandler';
import type { SignInStatsHandlers } from '../SignInStats/SignInStatsHandler';
import type { StatsConnectionViews } from '../StatsConnectionViews';
import type { DisconnectStats } from './DisconnectStats';

export class DisconnectStatsHandler {
    constructor(
        private readonly connections: StatsConnectionRepository,
        private readonly refresh: RefreshStatsHandler,
        private readonly views: StatsConnectionViews,
        private readonly signIns: SignInStatsHandlers,
    ) {}

    handle({ platform }: DisconnectStats): StatsConnectionView[] {
        if (platform !== StatSource.Instagram) {
            this.signIns[platform as SignInPlatform].cancel();
        }
        this.connections.remove(platform);
        this.refresh.cancel(platform);
        this.refresh.notify();
        return this.views.all();
    }
}
