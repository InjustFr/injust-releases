import type { StatsFailure } from '../StatsFailure';
import { InvalidStatsConnection } from './InvalidStatsConnection';

export class StatsPlatformFailed extends InvalidStatsConnection {
    constructor(readonly failure: StatsFailure) {
        super(`stats.platform_${failure}`);
    }
}
