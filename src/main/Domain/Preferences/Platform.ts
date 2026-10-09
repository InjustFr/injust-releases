export const Platform = {
    Instagram: 'instagram',
    TikTok: 'tiktok',
    YoutubeShorts: 'youtube_shorts',
} as const;
export type Platform = (typeof Platform)[keyof typeof Platform];

export const PLATFORMS: readonly Platform[] = Object.values(Platform);

export const isPlatform = (raw: string): raw is Platform => (PLATFORMS as readonly string[]).includes(raw);
