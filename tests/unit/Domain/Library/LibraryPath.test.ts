import { describe, expect, it } from 'vitest';
import { LibraryPath } from '../../../../src/main/Domain/Library/LibraryPath';

describe('LibraryPath', () => {
    it('normalizes to NFC without a trailing slash', () => {
        expect(LibraryPath.normalize('/Users/louis/Nextcloud/Injust/Enregistrements téléphones/')).toBe(
            '/Users/louis/Nextcloud/Injust/Enregistrements téléphones',
        );
        expect(LibraryPath.normalize('/')).toBe('/');
    });

    it('checks containment on folder boundaries, case-sensitively', () => {
        expect(LibraryPath.isInside('/Users/louis/Music/Injust/Song', '/Users/louis/Music/Injust')).toBe(true);
        expect(LibraryPath.isInside('/Users/louis/Music/Injust', '/Users/louis/Music/Injust')).toBe(true);
        expect(LibraryPath.isInside('/Users/louis/Music/Injustice', '/Users/louis/Music/Injust')).toBe(false);
        expect(LibraryPath.isInside('/Users/louis/music/Injust/Song', '/Users/louis/Music/Injust')).toBe(false);
    });

    it('resolves a path relative to a root, with . for the root itself', () => {
        expect(LibraryPath.resolve('/Users/louis/Music/Injust', 'Break Me/Break Me.logicx')).toBe(
            '/Users/louis/Music/Injust/Break Me/Break Me.logicx',
        );
        expect(LibraryPath.resolve('/Users/louis/Music/Injust', '.')).toBe('/Users/louis/Music/Injust');
        expect(LibraryPath.resolve('/', 'Volumes')).toBe('/Volumes');
    });

    it('displays paths under the home folder with a tilde', () => {
        expect(LibraryPath.display('/Users/louis/Library/Application Support/Injust Releases', '/Users/louis')).toBe(
            '~/Library/Application Support/Injust Releases',
        );
        expect(LibraryPath.display('/Users/louis', '/Users/louis/')).toBe('~');
        expect(LibraryPath.display('/Users/louise/Music', '/Users/louis')).toBe('/Users/louise/Music');
        expect(LibraryPath.display('/Volumes/Drive', '/')).toBe('/Volumes/Drive');
    });
});
