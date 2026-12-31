export const StatsFailure = {
    Offline: 'offline',
    Refused: 'refused',
    Limit: 'limit',
    Incomplete: 'incomplete',
} as const;
export type StatsFailure = (typeof StatsFailure)[keyof typeof StatsFailure];

export const STATS_FAILURES: readonly StatsFailure[] = Object.values(StatsFailure);
