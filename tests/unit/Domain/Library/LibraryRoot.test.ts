import { describe, expect, it } from 'vitest';
import { DuplicateRootName } from '../../../../src/main/Domain/Library/Exception/DuplicateRootName';
import { DuplicateRootPath } from '../../../../src/main/Domain/Library/Exception/DuplicateRootPath';
import { EmptyRootName } from '../../../../src/main/Domain/Library/Exception/EmptyRootName';
import { NestedLibraryRoot } from '../../../../src/main/Domain/Library/Exception/NestedLibraryRoot';
import { LibraryRoot } from '../../../../src/main/Domain/Library/LibraryRoot';
import { LibraryRoots } from '../../../../src/main/Domain/Library/LibraryRoots';
import { newId } from '../../../../src/main/Domain/Shared/Id';
import { NOW } from '../../../support/SongFixtures';

const root = (name: string, path: string, position = 0): LibraryRoot => LibraryRoot.create(newId(), name, path, position, NOW);

describe('LibraryRoot (L1)', () => {
    it('has a trimmed name of 1 to 60 characters and a canonical path', () => {
        const music = root('  Music   folder ', '/Users/louis/Music/Injust/');
        expect([music.name(), music.path()]).toEqual(['Music folder', '/Users/louis/Music/Injust']);
        expect(root('x'.repeat(80), '/a').name()).toHaveLength(60);
        expect(() => root('   ', '/a')).toThrow(EmptyRootName);
        expect(() => root('Music', 'Music/Injust')).toThrow(RangeError);
    });

    it('relativizes and resolves the paths inside it', () => {
        const music = root('Music', '/Users/louis/Music/Injust');
        expect(music.contains('/Users/louis/Music/Injust/Break Me')).toBe(true);
        expect(music.contains('/Users/louis/Music/Injustice')).toBe(false);
        expect(music.relativize('/Users/louis/Music/Injust/Break Me/Mix.wav')).toBe('Break Me/Mix.wav');
        expect(music.relativize('/Users/louis/Music/Injust')).toBe('.');
        expect(music.resolve('Break Me/Mix.wav')).toBe('/Users/louis/Music/Injust/Break Me/Mix.wav');
    });

    it('renames and moves', () => {
        const music = root('Music', '/Users/louis/Music/Injust');
        music.rename(' Studio ');
        music.moveTo('/Volumes/Drive/Injust/');
        expect([music.name(), music.path()]).toEqual(['Studio', '/Volumes/Drive/Injust']);
        expect(() => {
            music.rename('');
        }).toThrow(EmptyRootName);
    });

    it('refuses a name already taken, ignoring case', () => {
        const roots = [root('Music', '/Users/louis/Music/Injust')];
        expect(() => {
            LibraryRoots.ensureName(roots, 'MUSIC');
        }).toThrow(DuplicateRootName);
        expect(() => {
            LibraryRoots.ensureName(roots, 'Nextcloud');
        }).not.toThrow();
        expect(() => {
            LibraryRoots.ensureName(roots, 'music', roots[0] ?? null);
        }).not.toThrow();
    });

    it('refuses the same folder twice and folders nested either way', () => {
        const music = root('Music', '/Users/louis/Music/Injust');
        const roots = [music];
        expect(() => {
            LibraryRoots.ensurePath(roots, '/Users/louis/Music/Injust');
        }).toThrow(DuplicateRootPath);
        expect(() => {
            LibraryRoots.ensurePath(roots, '/Users/louis/Music/Injust/Break Me');
        }).toThrow(NestedLibraryRoot);
        expect(() => {
            LibraryRoots.ensurePath(roots, '/Users/louis/Music');
        }).toThrow(NestedLibraryRoot);
        expect(() => {
            LibraryRoots.ensurePath(roots, '/Users/louis/Music/Injustice');
        }).not.toThrow();
        expect(() => {
            LibraryRoots.ensurePath(roots, '/Users/louis/Music/Injust', music);
        }).not.toThrow();
    });

    it('orders roots by position and finds the one containing a path', () => {
        const nextcloud = root('Nextcloud', '/Users/louis/Nextcloud/Injust', 1);
        const music = root('Music', '/Users/louis/Music/Injust', 0);
        expect(LibraryRoots.ordered([nextcloud, music]).map((candidate) => candidate.name())).toEqual(['Music', 'Nextcloud']);
        expect(LibraryRoots.nextPosition([nextcloud, music])).toBe(2);
        expect(LibraryRoots.nextPosition([])).toBe(0);
        expect(LibraryRoots.containing([nextcloud, music], '/Users/louis/Nextcloud/Injust/a.md')).toBe(nextcloud);
        expect(LibraryRoots.containing([nextcloud, music], '/Volumes/a.md')).toBeNull();
    });
});
