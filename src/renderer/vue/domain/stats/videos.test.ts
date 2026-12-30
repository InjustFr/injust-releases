import { describe, expect, it } from 'vitest';
import type { StatVideoView } from '../../../../contract/views';
import { filterVideos, NONE, nextSort, ownColumns, sortVideos, videoOptions } from './videos';

const video = (id: string, over: Partial<StatVideoView>): StatVideoView => ({
    id,
    source: 'instagram',
    day: '2027-10-01',
    song: null,
    series: null,
    engagement: null,
    sharesPer100: null,
    metrics: {},
    ...over,
});

const videos = [
    video('a', { metrics: { views: 100, shares: 2 }, song: { id: 's1', title: 'Zèbre' } }),
    video('b', { source: 'youtube_shorts', metrics: { views: null, watch_hours: 1.5 }, series: { id: 'x', name: 'Gear' } }),
    video('c', { metrics: { views: 900 }, song: { id: 's2', title: 'Abysse' }, series: { id: 'x', name: 'Gear' } }),
];

const ids = (list: readonly StatVideoView[]): string[] => list.map((entry) => entry.id);

describe('videos table', () => {
    it('filters by platform, series and song, with a choice for none', () => {
        expect(ids(filterVideos(videos, { source: 'instagram', series: null, song: null }))).toEqual(['a', 'c']);
        expect(ids(filterVideos(videos, { source: null, series: 'x', song: NONE }))).toEqual(['b']);
        expect(ids(filterVideos(videos, { source: null, series: NONE, song: 's1' }))).toEqual(['a']);
        expect(videoOptions(videos, 'series')).toEqual([
            { value: 'x', label: 'Gear' },
            { value: NONE, label: null },
        ]);
        expect(videoOptions(videos, 'song').map((option) => option.label)).toEqual(['Abysse', 'Zèbre', null]);
    });

    it('sorts by any column, unknown last both ways', () => {
        expect(ids(sortVideos(videos, { column: 'views', descending: true }))).toEqual(['c', 'a', 'b']);
        expect(ids(sortVideos(videos, { column: 'views', descending: false }))).toEqual(['a', 'c', 'b']);
        expect(ids(sortVideos(videos, { column: 'song', descending: false }))).toEqual(['c', 'a', 'b']);
        expect(nextSort({ column: 'day', descending: true }, 'views')).toEqual({ column: 'views', descending: true });
        expect(nextSort({ column: 'views', descending: true }, 'views')).toEqual({ column: 'views', descending: false });
        expect(nextSort({ column: 'views', descending: true }, 'song')).toEqual({ column: 'song', descending: false });
    });

    it('shows a platform figure only when a listed video has it', () => {
        expect(ownColumns(videos)).toEqual(['shares', 'watch_hours']);
        expect(ownColumns(filterVideos(videos, { source: 'youtube_shorts', series: null, song: null }))).toEqual(['watch_hours']);
    });
});
