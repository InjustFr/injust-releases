import { StatGrain } from './StatGrain';
import { StatSource } from './StatSource';

export const StatFormat = {
    SpotifyAudience: 's4a_audience',
    SpotifySongs: 's4a_songs',
    SpotifySongTimeline: 's4a_song_timeline',
    InstagramPosts: 'ig_posts',
    InstagramFetched: 'ig_fetched',
    TikTokContent: 'tt_content',
    TikTokOverview: 'tt_overview',
    TiktokFetched: 'tt_fetched',
    YoutubeTable: 'yt_table',
    YoutubeFetched: 'yt_fetched',
} as const;
export type StatFormat = (typeof StatFormat)[keyof typeof StatFormat];

export const STAT_FORMATS: readonly StatFormat[] = Object.values(StatFormat);

export const RefusedStatFile = {
    Playlists: 'playlists',
    Chart: 'chart',
    Totals: 'totals',
    Facebook: 'facebook',
    Xlsx: 'xlsx',
} as const;
export type RefusedStatFile = (typeof RefusedStatFile)[keyof typeof RefusedStatFile];

const SHAPES: Readonly<Record<StatFormat, { source: StatSource; grain: StatGrain }>> = {
    [StatFormat.SpotifyAudience]: { source: StatSource.Spotify, grain: StatGrain.ArtistDay },
    [StatFormat.SpotifySongs]: { source: StatSource.Spotify, grain: StatGrain.SongPeriod },
    [StatFormat.SpotifySongTimeline]: { source: StatSource.Spotify, grain: StatGrain.SongDay },
    [StatFormat.InstagramPosts]: { source: StatSource.Instagram, grain: StatGrain.Post },
    [StatFormat.InstagramFetched]: { source: StatSource.Instagram, grain: StatGrain.Post },
    [StatFormat.TikTokContent]: { source: StatSource.TikTok, grain: StatGrain.Post },
    [StatFormat.TikTokOverview]: { source: StatSource.TikTok, grain: StatGrain.ArtistDay },
    [StatFormat.TiktokFetched]: { source: StatSource.TikTok, grain: StatGrain.Post },
    [StatFormat.YoutubeTable]: { source: StatSource.YoutubeShorts, grain: StatGrain.Post },
    [StatFormat.YoutubeFetched]: { source: StatSource.YoutubeShorts, grain: StatGrain.Post },
};

export const StatFormats = {
    of(raw: string): StatFormat {
        const format = STAT_FORMATS.find((candidate) => candidate === raw);
        if (format === undefined) {
            throw new RangeError(`Not a stats format: ${raw}`);
        }
        return format;
    },

    sourceOf(format: StatFormat): StatSource {
        return SHAPES[format].source;
    },

    grainOf(format: StatFormat): StatGrain {
        return SHAPES[format].grain;
    },

    isFetched(format: StatFormat): boolean {
        return format === StatFormat.InstagramFetched || format === StatFormat.YoutubeFetched || format === StatFormat.TiktokFetched;
    },

    hasPeriod(format: StatFormat): boolean {
        return format === StatFormat.SpotifySongs;
    },
};
