import type { StatsConnectionView } from '../../../contract/views';
import type { StatsConnectionRepository } from '../Domain/StatsConnectionRepository';
import { StatSource } from '../Domain/StatSource';

export const CONNECTABLE = [StatSource.Instagram] as const;

export class StatsConnectionViews {
    constructor(
        private readonly connections: StatsConnectionRepository,
        private readonly refresh: { isRunning(platform: StatSource): boolean },
    ) {}

    all(): StatsConnectionView[] {
        return CONNECTABLE.map((platform) => {
            const state = this.connections.find(platform)?.toState();
            return {
                platform,
                state: state === undefined ? 'disconnected' : state.refused ? 'needs_token' : 'connected',
                lastUpdateAt: state?.lastGoodAt?.toString() ?? null,
                error: state?.lastError ?? null,
                reels: state?.reels ?? null,
                running: this.refresh.isRunning(platform),
            };
        });
    }
}
