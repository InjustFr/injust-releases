import { describe, expect, it } from 'vitest';
import type { ImportCandidateView, ImportClassification } from '../../../../contract/views';
import { defaultImportRoot, defaultSelection, groupOf, importGroups, selectedNames, suggestionRoot } from './importGroups';

const candidate = (name: string, classification: ImportClassification, selectedByDefault = true): ImportCandidateView => ({
    name,
    path: `/home/Music/Injust/${name}`,
    classification,
    title: name,
    song: null,
    variantOf: null,
    songFolders: 0,
    logicProject: null,
    bounce: null,
    selectedByDefault,
});

const root = (name: string, path: string, exists = true) => ({ id: name, name, path, exists });

describe('import groups', () => {
    const candidates = [
        candidate('Old stuff', 'empty', false),
        candidate('Dark Anger', 'song'),
        candidate('01 - Album', 'collection', false),
        candidate('She needs help', 'matched'),
        candidate('Break Me', 'already_imported', false),
        candidate('Locked', 'unreadable', false),
        candidate('Dark Anger - mix test', 'variant'),
    ];

    it('groups the folders in the order of the sheet, empty and unreadable ones as skipped', () => {
        expect(importGroups(candidates).map((entry) => [entry.group, entry.candidates.map((c) => c.name)])).toEqual([
            ['song', ['Dark Anger']],
            ['matched', ['She needs help']],
            ['variant', ['Dark Anger - mix test']],
            ['collection', ['01 - Album']],
            ['already_imported', ['Break Me']],
            ['skipped', ['Old stuff', 'Locked']],
        ]);
        expect(groupOf('empty')).toBe('skipped');
    });

    it('starts from the folders selected by default, and only ever sends selectable ones', () => {
        const selection = defaultSelection(candidates);
        expect([...selection]).toEqual(['Dark Anger', 'She needs help', 'Dark Anger - mix test']);
        selection.add('Break Me');
        selection.add('01 - Album');
        selection.delete('She needs help');
        expect(selectedNames(candidates, selection)).toEqual(['Dark Anger', 'Dark Anger - mix test']);
    });

    it('imports from the Music folder by default, and finds files in Nextcloud', () => {
        const roots = [root('Nextcloud', '/home/Nextcloud/Injust'), root('Music', '/home/Music/Injust')];
        expect(defaultImportRoot(roots)?.name).toBe('Music');
        expect(defaultImportRoot([root('Music', '/m', false), root('Archive', '/a')])?.name).toBe('Archive');
        expect(defaultImportRoot([])).toBeNull();
        expect(suggestionRoot(roots, '/home/Music/Injust')?.name).toBe('Nextcloud');
        expect(suggestionRoot([root('Music', '/home/Music/Injust'), root('Archive', '/a')], '/home/Music/Injust/02')?.name).toBe('Archive');
        expect(suggestionRoot([root('Music', '/home/Music/Injust')], '/home/Music/Injust')?.name).toBe('Music');
    });
});
