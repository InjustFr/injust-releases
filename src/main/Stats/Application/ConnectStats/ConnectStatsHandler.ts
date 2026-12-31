import type { StatsConnectionView } from '../../../../contract/views';
import type { Today } from '../../../Shared/Application/Today';
import { newId } from '../../../Shared/Domain/Id';
import { StatsConnection } from '../../Domain/StatsConnection';
import type { StatsConnectionRepository } from '../../Domain/StatsConnectionRepository';
import { StatSource } from '../../Domain/StatSource';
import type { RefreshStatsHandler } from '../RefreshStats/RefreshStatsHandler';
import type { StatsConnectionViews } from '../StatsConnectionViews';
import type { TokenPlatform, TokenVault, WorkQueue } from '../StatsPlatform';
import type { ConnectStats } from './ConnectStats';

export class ConnectStatsHandler {
    constructor(
        private readonly connections: StatsConnectionRepository,
        private readonly platform: TokenPlatform,
        private readonly vault: TokenVault,
        private readonly queue: WorkQueue,
        private readonly today: Today,
        private readonly refresh: RefreshStatsHandler,
        private readonly views: StatsConnectionViews,
    ) {}

    async handle(command: ConnectStats): Promise<StatsConnectionView[]> {
        const platform = StatSource.Instagram;
        const before = this.connections.find(platform)?.id();
        await this.platform.check(command.token);
        const saved = await this.queue.enqueue(() => {
            if (this.connections.find(platform)?.id() !== before) {
                return false;
            }
            this.connections.save(
                StatsConnection.open(
                    platform,
                    newId<'StatsConnection'>(),
                    this.vault.seal(command.token),
                    this.today.now(),
                    this.connections.find(platform),
                ),
            );
            return true;
        });
        if (saved) {
            this.refresh.cancel(platform);
            void this.refresh.handle(platform);
        }
        return this.views.all();
    }
}
