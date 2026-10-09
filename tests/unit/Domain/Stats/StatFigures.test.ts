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
        const rows = [10, 20, 30].map((views, index) =>
            snapshot({ externalKey: `k${String(index)}`, postKey: `p${String(index)}`, values: { views, saves: views } }),
        );
        const byKind = new StatFigures(rows).byKind((key) => (key === 'none' ? null : 'performance'));
        expect(byKind.get('performance')).toEqual([
            { source: 'instagram', posts: 3, medianViews: 20, medianShares: null, medianSaves: 20 },
        ]);
    });
});
