import { describe, expect, it } from 'vitest';
import type { ReleaseResultsView } from '../../../../contract/views';
import { releaseRef } from '../../testing/fixtures';
import { isOut, latestDay, sharedGroups, uncovered } from './release';

const results = (over: Partial<ReleaseResultsView> = {}): ReleaseResultsView => ({
    spotify: [],
    window: null,
    platforms: [],
    ...over,
});

describe('release results', () => {
    it('are shown once the release is out', () => {
        expect(isOut('2027-07-30', '2027-10-22')).toBe(true);
        expect(isOut('2027-07-30', '2027-07-30')).toBe(true);
        expect(isOut('2027-07-30', '2027-07-29')).toBe(false);
        expect(isOut(null, '2027-07-29')).toBe(false);
    });

    it('group the songs shared with another release', () => {
        const ep = releaseRef({ id: 'ep', title: 'Untitled EP' });
        const shared = [{ song: { id: 'lsfu', title: 'Life’s So Fucked Up' }, release: ep }];
        expect(
            sharedGroups(
                results({
                    spotify: [{ period: '28day', metrics: {}, asOf: '2027-10-20', sharedSongs: shared }],
                }),
            ),
        ).toEqual([{ release: ep, songs: [{ id: 'lsfu', title: 'Life’s So Fucked Up' }] }]);
    });

    it('name the sources with no file covering the release', () => {
        expect(uncovered(null)).toEqual(['spotify', 'instagram', 'tiktok', 'youtube_shorts']);
        expect(
            uncovered(
                results({
                    spotify: [{ period: '28day', metrics: {}, asOf: '2027-10-20', sharedSongs: [] }],
                    platforms: [{ source: 'instagram', posts: 21, metrics: {}, asOf: '2027-10-17' }],
                }),
            ),
        ).toEqual(['tiktok', 'youtube_shorts']);
        expect(uncovered(results({ window: { streams: 1, followersGained: 1, from: 'a', to: 'b', covered: true } }))).toEqual([
            'instagram',
            'tiktok',
            'youtube_shorts',
        ]);
    });

    it('give the latest as-of day of each source, in source order', () => {
        expect(latestDay(null)).toEqual([]);
        expect(
            latestDay(
                results({
                    spotify: [
                        { period: '28day', metrics: {}, asOf: '2027-10-20', sharedSongs: [] },
                        { period: 'all', metrics: {}, asOf: '2027-10-14', sharedSongs: [] },
                    ],
                    platforms: [{ source: 'instagram', posts: 2, metrics: {}, asOf: '2027-10-17' }],
                }),
            ),
        ).toEqual([
            { source: 'spotify', day: '2027-10-20' },
            { source: 'instagram', day: '2027-10-17' },
        ]);
    });
});
