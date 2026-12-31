import type { SignInPlatform, StatSource } from '../../../../contract/views';

export const signInScope = (platform: SignInPlatform): 'tiktok' | 'youtube' => (platform === 'tiktok' ? 'tiktok' : 'youtube');

const FILE_SOURCES: Readonly<Record<string, StatSource>> = {
    ig_fetched: 'instagram',
    ig_posts: 'instagram',
    tt_fetched: 'tiktok',
    tt_content: 'tiktok',
    yt_fetched: 'youtube_shorts',
    yt_table: 'youtube_shorts',
};

export const fileSource = (format: string): StatSource => FILE_SOURCES[format] ?? 'instagram';

export const isFetchedFormat = (format: string): boolean => format.endsWith('_fetched');
