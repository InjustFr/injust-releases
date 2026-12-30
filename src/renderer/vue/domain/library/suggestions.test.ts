import { describe, expect, it } from 'vitest';
import type { FileKind, LinkSuggestionView } from '../../../../contract/views';
import { acceptedItems, defaultSuggestionSelection, songsGainingMasters, suggestionGroups } from './suggestions';

const suggestion = (key: string, kind: FileKind, version: number | null, target: LinkSuggestionView['target']): LinkSuggestionView => ({
    key,
    path: `/n/${key}`,
    displayPath: `~/n/${key}`,
    kind,
    version,
    target,
    reason: kind === 'master' ? 'master_name' : 'release_folder',
});

const release = { type: 'release' as const, id: 'R', title: 'Darkest Memories' };
const song = { type: 'song' as const, id: 'S', title: 'Break Me' };

describe('link suggestions', () => {
    const list = [
        suggestion('folder', 'folder', null, release),
        suggestion('m2', 'master', 2, song),
        suggestion('art', 'artwork', null, release),
        suggestion('m1', 'master', 1, song),
    ];

    it('groups the suggestions by the song or release they are for, in the order found', () => {
        expect(suggestionGroups(list).map((group) => [group.target.title, group.suggestions.map((item) => item.key)])).toEqual([
            ['Darkest Memories', ['folder', 'art']],
            ['Break Me', ['m2', 'm1']],
        ]);
    });

    it('selects everything except the older masters of a song', () => {
        expect([...defaultSuggestionSelection(list)]).toEqual(['folder', 'm2', 'art']);
    });

    it('sends only the chosen suggestions, and names the songs that gain masters', () => {
        const chosen = new Set(['art', 'm2']);
        expect(acceptedItems(list, chosen)).toEqual([
            { path: '/n/m2', kind: 'master', version: 2, target: { type: 'song', id: 'S' } },
            { path: '/n/art', kind: 'artwork', version: null, target: { type: 'release', id: 'R' } },
        ]);
        expect(songsGainingMasters(list, chosen)).toEqual(['S']);
        expect(songsGainingMasters(list, new Set(['art']))).toEqual([]);
    });
});
