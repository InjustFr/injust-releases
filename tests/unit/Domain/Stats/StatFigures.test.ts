import { describe, expect, it } from 'vitest';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import type { Id } from '../../../../src/main/Domain/Shared/Id';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';
import { Metrics, type MetricValues } from '../../../../src/main/Domain/Stats/Metrics';
import { StatFigures } from '../../../../src/main/Domain/Stats/StatFigures';
import type { StatSnapshot } from '../../../../src/main/Domain/Stats/StatSnapshot';

let counter = 0;
const snapshot = (over: Partial<StatSnapshot> & { values?: MetricValues }): StatSnapshot => {
    counter += 1;
    const { values, ...rest } = over;
    return {
        id: `R${String(counter)}` as Id<'StatRow'>,
        importId: 'I1' as Id<'StatImport'>,
        source: 'instagram',
        grain: 'post',
        externalKey: 'k1',
        day: Day.of('2026-07-10'),
        publishedAt: null,
        label: null,
        isVideo: true,
        songId: null,
        postKey: null,
        match: 'auto',
        metrics: Metrics.of(values ?? {}),
        format: 'ig_posts',
        asOf: Day.of('2026-09-28'),
        period: null,
        importedAt: Instant.of('2026-10-01T07:00:00.000Z'),
        ...rest,
    };
};

describe('StatFigures (N10–N12)', () => {
    it('keeps the latest as-of day, then the latest import, and never adds two snapshots of one row', () => {
        const old = snapshot({ asOf: Day.of('2026-08-01'), values: { views: 100 }, postKey: 'p' });
        const fresh = snapshot({ asOf: Day.of('2026-09-01'), values: { views: 300 }, postKey: 'p', importId: 'I2' as Id<'StatImport'> });
        const sameDayLater = snapshot({
            asOf: Day.of('2026-09-01'),
            values: { views: 250 },
            postKey: 'p',
            importId: 'I3' as Id<'StatImport'>,
            importedAt: Instant.of('2026-10-02T07:00:00.000Z'),
        });
        expect(new StatFigures([old, fresh]).forPost('p').map((row) => row.metrics.get('views'))).toEqual([300]);
        expect(new StatFigures([fresh, old]).forPost('p').map((row) => row.metrics.get('views'))).toEqual([300]);
        expect(new StatFigures([old, fresh, sameDayLater]).forPost('p').map((row) => row.metrics.get('views'))).toEqual([250]);
    });

    it('sums a song over its posts and song-only rows, following the post’s current song', () => {
        const figures = new StatFigures([
            snapshot({ externalKey: 'a', postKey: 'p1', songId: 'old' as Id<'Song'>, values: { views: 10, shares: 1 } }),
            snapshot({ externalKey: 'b', postKey: 'p2', songId: 's' as Id<'Song'>, values: { views: 20, shares: null } }),
            snapshot({ externalKey: 'c', postKey: null, songId: 's' as Id<'Song'>, values: { views: 5 } }),
            snapshot({ externalKey: 'd', postKey: null, songId: 's' as Id<'Song'>, match: 'none', values: { views: 1000 } }),
        ]);
        const rows = figures.songRows('s' as Id<'Song'>, (key) => (key === 'p1' ? ('s' as Id<'Song'>) : key === 'p2' ? undefined : null));
        expect(StatFigures.sum(rows).metrics.toRecord()).toEqual({ views: 35, shares: 1 });
        expect(StatFigures.sum(rows).rows).toBe(3);
    });

    it('sums Spotify per period and flags a song listed twice', () => {
        const song = 's' as Id<'Song'>;
        const figures = new StatFigures([
            snapshot({
                source: 'spotify',
                grain: 'song_period',
                day: null,
                externalKey: 's|2026-01-02',
                songId: song,
                period: '28day',
                values: { streams: 10 },
            }),
            snapshot({
                source: 'spotify',
                grain: 'song_period',
                day: null,
                externalKey: 's|2026-03-06',
                songId: song,
                period: '28day',
                values: { streams: 5 },
            }),
            snapshot({
                source: 'spotify',
                grain: 'song_period',
                day: null,
                externalKey: 's|2026-01-02',
                songId: song,
                period: 'all',
                values: { streams: 99 },
            }),
        ]);
        expect(figures.spotifySong([song]).map((entry) => [entry.period, entry.metrics.get('streams'), entry.twice])).toEqual([
            ['28day', 15, true],
            ['all', 99, false],
        ]);
    });

    it('counts only the latest songs table of each period, never rows an older table has and the newer one lacks', () => {
        const song = 's' as Id<'Song'>;
        const row = (over: Partial<StatSnapshot> & { values?: MetricValues }): StatSnapshot =>
            snapshot({ source: 'spotify', grain: 'song_period', day: null, songId: song, period: '28day', ...over });
        const figures = new StatFigures([
            row({ externalKey: 'magic|2026-01-01', asOf: Day.of('2026-02-01'), values: { streams: 100 } }),
            row({
                externalKey: 'magic - original mix|2026-01-01',
                asOf: Day.of('2026-04-01'),
                importId: 'I2' as Id<'StatImport'>,
                values: { streams: 7 },
            }),
            row({ externalKey: 'magic|2026-01-01', period: 'all', values: { streams: 500 } }),
        ]);
        expect(
            figures
                .spotifySong([song])
                .map((entry) => [entry.period, entry.metrics.get('streams'), entry.rows, entry.twice, entry.asOf?.toString()]),
        ).toEqual([
            ['28day', 7, 1, false, '2026-04-01'],
            ['all', 500, 1, false, '2026-09-28'],
        ]);
        expect(figures.spotifyLabels().map((entry) => entry.externalKey)).toEqual(['magic - original mix|2026-01-01', 'magic|2026-01-01']);
    });

    it('reads the release window from the audience timeline, covered or not', () => {
        const days = Array.from({ length: 30 }, (_, offset) =>
            snapshot({
                source: 'spotify',
                grain: 'artist_day',
                externalKey: 'artist',
                day: Day.of('2026-07-09').plus(offset),
                values: { streams: 10, followers: 400 + offset },
            }),
        );
        expect(new StatFigures(days).window(Day.of('2026-07-10'))).toMatchObject({ streams: 280, followersGained: 28, covered: true });
        const partial = new StatFigures(days.slice(0, 20)).window(Day.of('2026-07-10'));
        expect(partial).toMatchObject({ streams: null, followersGained: null, covered: false });
        expect(new StatFigures([]).window(Day.of('2026-07-10'))).toBeNull();
    });

    it('takes the median of a kind from 3 posts: the middle, or the mean of the middle two rounded down', () => {
        expect(StatFigures.median([5, 1])).toBeNull();
        expect(StatFigures.median([5, 1, 3])).toBe(3);
        expect(StatFigures.median([1, 2, 4, 10])).toBe(3);
        expect(StatFigures.median([1, 2, 3, 4])).toBe(2);
    });

    it('counts a video imported in several files once, with its latest figures', () => {
        const figures = new StatFigures([
            snapshot({ externalKey: 'a', postKey: 'p', asOf: Day.of('2026-08-01'), values: { views: 100 } }),
            snapshot({ externalKey: 'a', postKey: 'p', importId: 'I2' as Id<'StatImport'>, values: { views: 300 } }),
        ]);
        expect(figures.groups(() => 'all').map((group) => [group.videos, group.best?.metrics.get('views')])).toEqual([[1, 300]]);
        expect(figures.matchedVideos()).toHaveLength(1);
    });

    it('counts matched and unmatched videos, song-only rows included, never ignored rows or photos', () => {
        const figures = new StatFigures([
            snapshot({ externalKey: 'post', postKey: 'p' }),
            snapshot({ externalKey: 'songOnly', postKey: null, songId: 's' as Id<'Song'> }),
            snapshot({ externalKey: 'unmatched', match: 'none' }),
            snapshot({ externalKey: 'ignored', match: 'ignored' }),
            snapshot({ externalKey: 'photo', match: 'not_video', isVideo: false }),
        ]);
        expect(figures.videos().map((row) => row.externalKey)).toEqual(['post', 'songOnly', 'unmatched']);
        expect(figures.matchedVideos().map((row) => row.externalKey)).toEqual(['post', 'songOnly']);
    });

    it('groups matched videos per platform, with the median of 3, the best video and the last 28 days against the 28 before', () => {
        const at = (externalKey: string, day: string, views: number | null, source: StatSnapshot['source'] = 'instagram'): StatSnapshot =>
            snapshot({ externalKey, day: Day.of(day), source, values: { views }, asOf: Day.of('2026-09-28') });
        const figures = new StatFigures([
            at('a', '2026-09-28', 10),
            at('b', '2026-09-01', 30),
            at('c', '2026-08-31', 20),
            at('d', '2026-08-04', 500),
            at('e', '2026-08-03', null),
            at('t', '2026-09-20', 7, 'tiktok'),
        ]);
        const groups = figures.groups((row) => (row.externalKey === 'e' ? null : 'all'));
        expect(groups.map((group) => [group.source, group.key, group.videos])).toEqual([
            ['instagram', 'all', 4],
            ['instagram', null, 1],
            ['tiktok', 'all', 1],
        ]);
        expect(groups[0]).toMatchObject({
            views: { median: 25, videos: 4 },
            recent: { median: null, videos: 2 },
            previous: { median: null, videos: 2 },
        });
        expect(groups[0]?.best?.externalKey).toBe('d');
        expect(groups[1]).toMatchObject({ best: null, views: { median: null, videos: 0 } });
        expect(groups[2]?.sharesPer100).toBeNull();
    });

    it('compares the videos posted in the 28 days ending on a platform’s latest as-of day with the 28 before', () => {
        const figures = new StatFigures([
            ...['2026-09-28', '2026-09-10', '2026-09-01'].map((day, index) =>
                snapshot({ externalKey: day, day: Day.of(day), match: 'none', values: { views: 10 * (index + 1) } }),
            ),
            snapshot({ externalKey: 'before', day: Day.of('2026-08-31'), values: { views: 1 } }),
            snapshot({ externalKey: 'older', day: Day.of('2026-08-03'), values: { views: 1 } }),
        ]);
        const [entry] = figures.overview();
        expect([entry?.asOf.toString(), entry?.now.videos, entry?.now.views.median, entry?.previous.videos]).toEqual([
            '2026-09-28',
            3,
            20,
            1,
        ]);
        expect(new StatFigures([]).overview()).toEqual([]);
    });

    it('takes the median per month posted over 12 months at most, a month of fewer than 3 videos being thin', () => {
        const video = (externalKey: string, day: string, views: number): StatSnapshot =>
            snapshot({ externalKey, day: Day.of(day), values: { views } });
        const [chart] = new StatFigures([
            video('old', '2025-09-30', 999),
            video('first', '2025-10-01', 5),
            video('a', '2026-08-01', 10),
            video('b', '2026-08-02', 30),
            video('c', '2026-08-03', 20),
        ]).months();
        expect(chart?.months).toHaveLength(12);
        expect(chart?.months[0]).toEqual({ month: '2025-10', videos: 1, median: null, views: [5] });
        expect(chart?.months[1]).toEqual({ month: '2025-11', videos: 0, median: null, views: [] });
        expect(chart?.months[10]).toEqual({ month: '2026-08', videos: 3, median: 20, views: [] });
        expect(chart?.months[11]?.month).toBe('2026-09');
    });

    it('pools the platforms, each over its own 28 days ending on its own as-of day, unknown never 0', () => {
        const video = (source: StatSnapshot['source'], day: string, asOf: string, values: MetricValues): StatSnapshot =>
            snapshot({ source, externalKey: `${source}-${day}`, day: Day.of(day), asOf: Day.of(asOf), values });
        const actions = { comments: 1, shares: 2, saves: 3, likes: 4 };
        const figures = new StatFigures([
            video('instagram', '2026-09-28', '2026-09-28', { views: 100, ...actions }),
            video('instagram', '2026-08-31', '2026-09-28', { views: 50, ...actions }),
            video('tiktok', '2026-08-20', '2026-08-31', { views: 300, ...actions }),
            video('tiktok', '2026-08-21', '2026-08-31', { views: null, ...actions }),
            video('youtube_shorts', '2026-08-25', '2026-08-31', { views: 1000, watch_hours: 1, duration_seconds: 30 }),
        ]);
        const all = figures.allOverview();
        expect(all?.platforms.map((entry) => [entry.source, entry.asOf.toString()])).toEqual([
            ['instagram', '2026-09-28'],
            ['tiktok', '2026-08-31'],
            ['youtube_shorts', '2026-08-31'],
        ]);
        expect(all?.now).toEqual({
            videos: 4,
            views: { total: 1400, videos: 3 },
            median: 300,
            interactions: { total: 20, videos: 3 },
            engagement: { rate: 13 / 400, videos: 2 },
        });
        expect(all?.previous).toMatchObject({ videos: 1, views: { total: 50, videos: 1 }, median: null });
        expect(all?.now.videos).toBe(figures.overview().reduce((total, entry) => total + entry.now.videos, 0));
    });

    it('gives a YouTube-only catalogue views, and no interactions or engagement', () => {
        const recent = new StatFigures([
            snapshot({ source: 'youtube_shorts', day: Day.of('2026-09-20'), values: { views: 10 } }),
        ]).allOverview();
        expect(recent?.now).toMatchObject({
            views: { total: 10, videos: 1 },
            interactions: { total: null, videos: 0 },
            engagement: { rate: null, videos: 0 },
        });
        expect(recent?.previous.views).toEqual({ total: null, videos: 0 });
        expect(new StatFigures([]).allOverview()).toBeNull();
        expect(new StatFigures([]).allMonths()).toEqual([]);
    });

    it('splits every platform by month posted, ending on the latest as-of month, from the first video', () => {
        const video = (source: StatSnapshot['source'], day: string, asOf: string, views: number): StatSnapshot =>
            snapshot({ source, externalKey: day, day: Day.of(day), asOf: Day.of(asOf), values: { views } });
        const months = new StatFigures([
            video('tiktok', '2026-07-02', '2026-07-31', 5),
            video('instagram', '2026-09-03', '2026-09-28', 7),
        ]).allMonths();
        expect(months.map((month) => [month.month, month.total.videos, month.total.views.total])).toEqual([
            ['2026-07', 1, 5],
            ['2026-08', 0, null],
            ['2026-09', 1, 7],
        ]);
        expect(months[0]?.parts.map((part) => [part.source, part.views.total])).toEqual([
            ['instagram', null],
            ['tiktok', 5],
        ]);
        const long = new StatFigures([video('tiktok', '2025-01-01', '2026-09-28', 1), video('instagram', '2026-09-01', '2026-09-28', 1)]);
        expect(long.allMonths().map((month) => month.month)).toHaveLength(12);
        expect(long.allMonths()[0]?.month).toBe('2025-10');
    });

    it('reads the Spotify days, their 28-day totals only when complete, and the latest listeners and followers', () => {
        const day = (offset: number, values: MetricValues): StatSnapshot =>
            snapshot({
                source: 'spotify',
                grain: 'artist_day',
                externalKey: 'artist',
                day: Day.of('2026-07-01').plus(offset),
                asOf: Day.of('2026-07-01').plus(55),
                values,
            });
        const all = Array.from({ length: 56 }, (_, offset) => day(offset, { streams: offset < 28 ? 1 : 2, followers: 100 + offset }));
        expect(new StatFigures(all).audienceOverview()).toMatchObject({
            streams: { now: 56, previous: 28, nowDays: 28, previousDays: 28 },
            followers: { now: 155, previous: 127 },
            monthlyListeners: { now: null, previous: null },
        });
        const gap = new StatFigures(all.filter((_, offset) => offset !== 30 && offset !== 55));
        expect(gap.audienceOverview()).toMatchObject({
            streams: { now: null, previous: 28, nowDays: 26 },
            followers: { now: 154, previous: 126 },
        });
        expect(gap.audience()?.days).toHaveLength(54);
        expect(new StatFigures([]).audience()).toBeNull();
        expect(new StatFigures([]).audienceOverview()).toBeNull();
    });
});
