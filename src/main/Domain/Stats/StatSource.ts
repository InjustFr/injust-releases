export const StatSource = {
    Spotify: 'spotify',
    Instagram: 'instagram',
    TikTok: 'tiktok',
    YoutubeShorts: 'youtube_shorts',
} as const;
export type StatSource = (typeof StatSource)[keyof typeof StatSource];

export const STAT_SOURCES: readonly StatSource[] = Object.values(StatSource);

export const StatSources = {
    of(raw: string): StatSource {
        const source = STAT_SOURCES.find((candidate) => candidate === raw);
        if (source === undefined) {
            throw new RangeError(`Not a stats source: ${raw}`);
        }
        return source;
    },

    isSocial(source: StatSource): boolean {
        return source !== StatSource.Spotify;
    },
};
