import type { StatsConnection } from './StatsConnection';
import type { StatSource } from './StatSource';

export interface StatsConnectionRepository {
    find(platform: StatSource): StatsConnection | null;
    save(connection: StatsConnection): void;
    remove(platform: StatSource): void;
}
