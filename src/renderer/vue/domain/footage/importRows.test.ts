import { describe, expect, it } from 'vitest';
import type { ClipImportRowView } from '../../../../contract/views';
import { fileName, importFiles, initialChoice, libraryRows, newRows, tagTicked } from './importRows';

const row = (path: string, over: Partial<ClipImportRowView> = {}): ClipImportRowView => ({
    path,
    folder: '',
    size: 10,
    probe: null,
    guess: { songId: 'snh', kind: 'guitar_playthrough' },
    state: 'new',
    inLibraryAs: null,
    ...over,
});

describe('clip import sheet (J4, J5)', () => {
    const rows = [row('a.mov'), row('day 2/b.mov', { guess: { songId: null, kind: null } }), row('c.mov', { state: 'in_library' })];

    it('selects every new file with its guesses', () => {
        const choice = initialChoice(rows);
        expect([...choice.selected]).toEqual(['a.mov', 'day 2/b.mov']);
        expect(choice.tags.get('day 2/b.mov')).toEqual({ songId: null, kind: null });
        expect(newRows(rows)).toHaveLength(2);
        expect(libraryRows(rows).map((entry) => entry.path)).toEqual(['c.mov']);
    });

    it('sends the selected files with the tags Louis kept or chose', () => {
        const choice = initialChoice(rows);
        choice.selected.delete('a.mov');
        choice.tags.set('day 2/b.mov', { songId: 'nge', kind: 'vocal_take' });
        expect(importFiles(rows, choice)).toEqual([{ path: 'day 2/b.mov', songId: 'nge', kind: 'vocal_take' }]);
    });

    it('sets a song or a kind on every ticked file at once, and leaves the others', () => {
        const choice = initialChoice(rows);
        choice.selected.delete('a.mov');
        const sung = tagTicked(choice, 'songId', 'nge');
        expect([sung.tags.get('a.mov'), sung.tags.get('day 2/b.mov')]).toEqual([
            { songId: 'snh', kind: 'guitar_playthrough' },
            { songId: 'nge', kind: null },
        ]);
        expect(tagTicked(sung, 'kind', 'performance').tags.get('day 2/b.mov')).toEqual({ songId: 'nge', kind: 'performance' });
        expect(choice.tags.get('day 2/b.mov')).toEqual({ songId: null, kind: null });
    });

    it('names a file by its last segment', () => {
        expect(fileName('day 2/b.mov')).toBe('b.mov');
        expect(fileName('a.mov')).toBe('a.mov');
    });
});
