import { describe, expect, it } from 'vitest';
import { songSummary } from '../../testing/fixtures';
import { ideaCount, studioSongs } from './studio';

describe('In the studio', () => {
    it('lists the songs needed by a deadline, then the other songs in progress, most advanced first, at most eight', () => {
        const focus = [songSummary({ id: 'snh', progress: 88 }), songSummary({ id: 'song5', progress: 34 })];
        const songs = [
            ...focus,
            songSummary({ id: 'idea', state: 'idea', progress: 0 }),
            songSummary({ id: 'low', progress: 20 }),
            songSummary({ id: 'high', progress: 70 }),
            songSummary({ id: 'done', state: 'finished', progress: 100 }),
        ];
        expect(studioSongs(focus, songs).map((song) => song.id)).toEqual(['snh', 'song5', 'high', 'low']);
        expect(studioSongs(focus, songs, 3).map((song) => song.id)).toEqual(['snh', 'song5', 'high']);
    });

    it('counts the ideas', () => {
        expect(ideaCount([songSummary({ state: 'idea' }), songSummary({ state: 'idea' }), songSummary()])).toBe(2);
    });
});
