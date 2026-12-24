import { describe, expect, it } from 'vitest';
import { statsTabOf, statsTabs } from './tabs';

const none: Parameters<typeof statsTabs>[0] = {
    overview: { social: [], spotify: null },
    progression: { months: [], spotify: null },
    bySeries: [],
    bySong: [],
    byKind: [],
    videos: [],
    spotifySongs: [],
};

const side = { videos: 0, views: { median: null, videos: 0 }, engagement: { rate: null, videos: 0 }, sharesPer100: null };
const social = { source: 'tiktok' as const, asOf: '2027-10-18', now: side, previous: side };
const song = { song: null, label: 'A song', periods: [] };

describe('Stats tabs', () => {
    it('leaves out a tab with nothing to show, Files never', () => {
        expect(statsTabs(none)).toEqual(['files']);
        expect(statsTabs({ ...none, overview: { social: [social], spotify: null } })).toEqual(['platforms', 'files']);
        expect(
            statsTabs({ ...none, progression: { months: [{ source: 'tiktok', asOf: '2027-10-18', months: [] }], spotify: null } }),
        ).toEqual(['platforms', 'files']);
        expect(statsTabs({ ...none, bySong: [{ source: 'tiktok', asOf: '2027-10-18', rows: [] }] })).toEqual(['videos', 'files']);
        expect(statsTabs({ ...none, spotifySongs: [song] })).toEqual(['spotify', 'files']);
        expect(statsTabs({ ...none, progression: { months: [], spotify: { asOf: '2027-10-18', days: [], releases: [] } } })).toEqual([
            'spotify',
            'files',
        ]);
    });

    it('reads the tab from the query, the first tab shown by default', () => {
        expect(statsTabOf('files', ['platforms', 'videos', 'files'])).toBe('files');
        expect(statsTabOf('videos', ['platforms', 'videos', 'files'])).toBe('videos');
        expect(statsTabOf(undefined, ['platforms', 'files'])).toBe('platforms');
        expect(statsTabOf('spotify', ['platforms', 'files'])).toBe('platforms');
        expect(statsTabOf('nope', ['spotify', 'files'])).toBe('spotify');
        expect(statsTabOf(['files'], ['videos', 'files'])).toBe('videos');
    });
});
