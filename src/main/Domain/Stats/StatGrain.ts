export const StatGrain = {
    SongPeriod: 'song_period',
    SongDay: 'song_day',
    ArtistDay: 'artist_day',
    Post: 'post',
} as const;
export type StatGrain = (typeof StatGrain)[keyof typeof StatGrain];

export const STAT_GRAINS: readonly StatGrain[] = Object.values(StatGrain);
