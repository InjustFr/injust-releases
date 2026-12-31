import type { StatsConnectionView } from '../../../contract/views';
import type { SignInFailure } from '../Domain/SignInFailure';
import type { StatsConnectionRepository } from '../Domain/StatsConnectionRepository';
import { StatSource } from '../Domain/StatSource';

const CONNECTABLE = [StatSource.Instagram, StatSource.YoutubeShorts, StatSource.TikTok] as const;

export class StatsConnectionViews {
    constructor(
        private readonly connections: StatsConnectionRepository,
        private readonly refresh: { isRunning(platform: StatSource): boolean },
        private readonly signIn: (platform: StatSource) => { waiting(): boolean; failure(): SignInFailure | null } | undefined,
    ) {}

    all(): StatsConnectionView[] {
        return CONNECTABLE.map((platform) => {
            const state = this.connections.find(platform)?.toState();
            return {
                platform,
                state: state === undefined ? 'disconnected' : state.refused ? 'needs_token' : 'connected',
                waiting: this.signIn(platform)?.waiting() ?? false,
                signInError: this.signIn(platform)?.failure() ?? null,
                lastUpdateAt: state?.lastGoodAt?.toString() ?? null,
                error: state?.lastError ?? null,
                reels: state?.reels ?? null,
                running: this.refresh.isRunning(platform),
            };
        });
    }
}
