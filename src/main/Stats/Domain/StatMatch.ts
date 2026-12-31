export const StatMatch = {
    Auto: 'auto',
    Alias: 'alias',
    Manual: 'manual',
    None: 'none',
    Ignored: 'ignored',
    NotVideo: 'not_video',
} as const;
export type StatMatch = (typeof StatMatch)[keyof typeof StatMatch];

export const STAT_MATCHES: readonly StatMatch[] = Object.values(StatMatch);
