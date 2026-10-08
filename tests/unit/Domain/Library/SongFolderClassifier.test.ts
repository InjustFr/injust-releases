import { describe, expect, it } from 'vitest';
import { SongFolderClassifier, type ImportCatalogue, type SongFolderScan } from '../../../../src/main/Domain/Library/SongFolderClassifier';

const scan = (name: string, signals: Partial<SongFolderScan> = {}): SongFolderScan => ({
    name,
    path: `/Music/Injust/${name}`,
    readable: true,
    hasProject: false,
    hasMarker: false,
    hasAudio: false,
    songFolders: 0,
    projectPath: null,
    ...signals,
});

const empty: ImportCatalogue = { songs: [], folderOwners: new Map(), linkedPaths: new Map() };

describe('SongFolderClassifier (I2)', () => {
    it('recognises song folders by a Logic project, the project marker or audio', () => {
        for (const signals of [{ hasProject: true }, { hasMarker: true }, { hasAudio: true }]) {
            const folder = scan('Dark Anger', signals);
            expect(SongFolderClassifier.classify(folder, [folder], empty)).toEqual({ classification: 'song', song: null, variantOf: null });
        }
    });

    it('marks folders already linked to a song', () => {
        const folder = scan('Break Me', { hasProject: true });
        const song = { id: 'song', title: 'Break Me', hasFolder: true };
        const catalogue: ImportCatalogue = { songs: [song], folderOwners: new Map([[folder.path, song]]), linkedPaths: new Map() };
        expect(SongFolderClassifier.classify(folder, [folder], catalogue)).toEqual({
            classification: 'already_imported',
            song,
            variantOf: null,
        });
    });

    it('matches a song without a folder link by its title, ignoring case, accents and punctuation', () => {
        const folder = scan('02 - She needs help', { hasProject: true });
        const song = { id: 'song', title: 'She Needs Help!', hasFolder: false };
        expect(
            SongFolderClassifier.classify(folder, [folder], { songs: [song], folderOwners: new Map(), linkedPaths: new Map() })
                .classification,
        ).toBe('matched');
        const linked = { ...song, hasFolder: true };
        expect(
            SongFolderClassifier.classify(folder, [folder], { songs: [linked], folderOwners: new Map(), linkedPaths: new Map() })
                .classification,
        ).toBe('song');
    });

    it('recognises a variant of another song folder, by the longest base', () => {
        const base = scan('Don’t know how to live my life', { hasProject: true });
        const shorter = scan('Don’t know', { hasProject: true });
        const variant = scan('Don’t know how to live my life - mix test', { hasProject: true });
        const siblings = [shorter, base, variant];
        expect(SongFolderClassifier.classify(variant, siblings, empty)).toEqual({
            classification: 'variant',
            song: null,
            variantOf: 'Don’t know how to live my life',
        });
        const song = { id: 'song', title: 'Don’t know how to live my life', hasFolder: true };
        const catalogue: ImportCatalogue = { songs: [song], folderOwners: new Map([[base.path, song]]), linkedPaths: new Map() };
        expect(SongFolderClassifier.classify(variant, siblings, catalogue).song).toBe(song);
        const imported = { ...variant, projectPath: `${variant.path}/mix test.logicx` };
        expect(
            SongFolderClassifier.classify(imported, siblings, {
                ...catalogue,
                linkedPaths: new Map([[`${variant.path}/mix test.logicx`, song]]),
            }),
        ).toEqual({ classification: 'already_imported', song, variantOf: 'Don’t know how to live my life' });
        expect(
            SongFolderClassifier.classify(scan('Old stuff - backup'), [scan('Old stuff'), scan('Old stuff - backup')], empty)
                .classification,
        ).toBe('empty');
    });

    it('tells collections, empty and unreadable folders apart', () => {
        expect(SongFolderClassifier.classify(scan('01 - Album', { songFolders: 11 }), [], empty).classification).toBe('collection');
        expect(SongFolderClassifier.classify(scan('Old stuff'), [], empty).classification).toBe('empty');
        expect(SongFolderClassifier.classify(scan('Locked', { readable: false, hasProject: true }), [], empty).classification).toBe(
            'unreadable',
        );
    });

    it('selects new, matched and variant folders by default', () => {
        expect(
            ['song', 'matched', 'variant', 'already_imported', 'collection', 'empty', 'unreadable'].map((classification) =>
                SongFolderClassifier.selectedByDefault(classification as never),
            ),
        ).toEqual([true, true, true, false, false, false, false]);
    });
});
