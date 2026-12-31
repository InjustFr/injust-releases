import type { StatsConnectionView } from '../../../contract/views';
import type { SignInFailure } from '../Domain/SignInFailure';
import type { StatsConnectionRepository } from '../Domain/StatsConnectionRepository';
import { StatSource } from '../Domain/StatSource';

const CONNECTABLE = [StatSource.Instagram, StatSource.YoutubeShorts] as const;

export class StatsConnectionViews {
    constructor(
        private readonly connections: StatsConnectionRepository,
        private readonly refresh: { isRunning(platform: StatSource): boolean },
        private readonly signIn: () => {
            waiting(platform: StatSource): boolean;
            failure(platform: StatSource): SignInFailure | null;
        },
    ) {}

    all(): StatsConnectionView[] {
        return CONNECTABLE.map((platform) => {
            const state = this.connections.find(platform)?.toState();
            return {
                platform,
                state: state === undefined ? 'disconnected' : state.refused ? 'needs_token' : 'connected',
                waiting: this.signIn().waiting(platform),
                signInError: this.signIn().failure(platform),
                lastUpdateAt: state?.lastGoodAt?.toString() ?? null,
                error: state?.lastError ?? null,
                reels: state?.reels ?? null,
                running: this.refresh.isRunning(platform),
            };
        });
    }
}
