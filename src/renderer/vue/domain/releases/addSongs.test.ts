import { describe, expect, it } from 'vitest';
import { songSummary } from '../../testing/fixtures';
import { newTitle, searchable, songOptions } from './addSongs';

const songs = [
    songSummary({ id: 'snh', title: 'She Needs Help', state: 'in_progress', progress: 88 }),
    songSummary({ id: 'nge', title: 'Never Good Enough', state: 'in_progress', progress: 73 }),
    songSummary({ id: 'idea', title: 'Dark Anger', state: 'idea', progress: 3 }),
    songSummary({ id: 'shelf', title: 'Été', state: 'shelved', progress: 10 }),
    songSummary({ id: 'lsfu', title: 'Life’s So Fucked Up', state: 'finished', progress: 100, hasFinalMaster: true }),
];

describe('songOptions', () => {
    it('lists the songs not on the release, grouped in progress, ideas, finished, most advanced first', () => {
        expect(songOptions(songs, new Set(['nge']), '').map((group) => [group.group, group.options.map((option) => option.id)])).toEqual([
            ['inProgress', ['snh']],
            ['ideas', ['shelf', 'idea']],
            ['finished', ['lsfu']],
        ]);
    });

    it('filters by title, ignoring case, accents and the kind of apostrophe', () => {
        expect(songOptions(songs, new Set(), 'ete').flatMap((group) => group.options.map((option) => option.id))).toEqual(['shelf']);
        expect(songOptions(songs, new Set(), "LIFE'S").flatMap((group) => group.options.map((option) => option.id))).toEqual(['lsfu']);
        expect(songOptions(songs, new Set(), 'zzz')).toEqual([]);
    });

    it('carries each song’s ink', () => {
        expect(songOptions(songs, new Set(), 'life')[0]?.options[0]?.ink).toEqual({ ink: 1, final: true });
    });
});

describe('new song titles', () => {
    it('collapses spaces and refuses an empty title', () => {
        expect(newTitle('  Dark   Anger ')).toBe('Dark Anger');
        expect(newTitle('   ')).toBeNull();
        expect(searchable(' Été ')).toBe('ete');
    });
});
