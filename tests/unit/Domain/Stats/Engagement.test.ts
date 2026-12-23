import { describe, expect, it } from 'vitest';
import type { Id } from '../../../../src/main/Domain/Shared/Id';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';
import { Engagement } from '../../../../src/main/Domain/Stats/Engagement';
import { Metrics, type MetricValues } from '../../../../src/main/Domain/Stats/Metrics';
import type { StatSnapshot } from '../../../../src/main/Domain/Stats/StatSnapshot';
import type { StatSource } from '../../../../src/main/Domain/Stats/StatSource';

const video = (source: StatSource, values: MetricValues): StatSnapshot => ({
    id: 'R' as Id<'StatRow'>,
    importId: 'I' as Id<'StatImport'>,
    source,
    grain: 'post',
    externalKey: 'k',
    day: Day.of('2026-07-10'),
    publishedAt: null,
    label: null,
    isVideo: true,
    songId: null,
    postKey: null,
    match: 'auto',
    metrics: Metrics.of(values),
    format: 'ig_posts',
    asOf: Day.of('2026-09-28'),
    period: null,
    importedAt: Instant.of('2026-10-01T07:00:00.000Z'),
});

describe('Engagement', () => {
    const instagram = (values: MetricValues): StatSnapshot =>
        video('instagram', { views: 100, comments: 1, shares: 2, saves: 3, likes: 50, ...values });

    it('reads Instagram as comments, shares and saves over views, only where all are known', () => {
        expect(Engagement.of([instagram({})])).toEqual({ rate: 0.06, videos: 1 });
        expect(Engagement.of([instagram({}), instagram({ views: 300, saves: null })])).toEqual({ rate: 0.06, videos: 1 });
        expect(Engagement.of([instagram({ saves: null })])).toEqual({ rate: null, videos: 0 });
        expect(Engagement.of([instagram({ views: 0 })])).toEqual({ rate: null, videos: 1 });
        expect(Engagement.sharesPer100([instagram({}), instagram({ views: 300, shares: 10 })])).toEqual({ rate: 3, videos: 2 });
        expect(Engagement.sharesPer100([instagram({ shares: null })]).rate).toBeNull();
        expect(Engagement.sharesPer100([instagram({ views: 0 })]).rate).toBeNull();
    });

    it('reads TikTok as likes, comments and shares over views, a group as the sum over the sum', () => {
        const tiktok = (views: number | null, likes: number | null): StatSnapshot =>
            video('tiktok', { views, likes, comments: 0, shares: 0 });
        expect(Engagement.of([tiktok(100, 10), tiktok(900, 10)])).toEqual({ rate: 0.02, videos: 2 });
        expect(Engagement.of([tiktok(100, null), tiktok(null, 10)])).toEqual({ rate: null, videos: 0 });
        expect(Engagement.of([tiktok(0, 0)]).rate).toBeNull();
    });

    it('reads YouTube Shorts as the average share of the video watched', () => {
        const short = (values: MetricValues): StatSnapshot =>
            video('youtube_shorts', { views: 100, watch_hours: 0.5, duration_seconds: 30, ...values });
        expect(Engagement.of([short({})])).toEqual({ rate: 0.6, videos: 1 });
        expect(Engagement.of([short({}), short({ views: 300, watch_hours: 0.5 })]).rate).toBe(0.3);
        expect(Engagement.of([short({ watch_hours: null })])).toEqual({ rate: null, videos: 0 });
        expect(Engagement.of([short({ duration_seconds: null })]).rate).toBeNull();
        expect(Engagement.of([short({ views: 0 })]).rate).toBeNull();
    });
});
