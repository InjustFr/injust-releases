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

    it('makes paths relative to a folder, with . for the folder itself', () => {
        expect(LibraryPath.relative('/Users/louis/Music/Injust/Break Me/Mix.wav', '/Users/louis/Music/Injust')).toBe('Break Me/Mix.wav');
        expect(LibraryPath.relative('/Users/louis/Music/Injust', '/Users/louis/Music/Injust')).toBe('.');
        expect(LibraryPath.relative('/Volumes/Drive', '/')).toBe('Volumes/Drive');
        expect(() => LibraryPath.relative('/Users/louis/Music/Injustice', '/Users/louis/Music/Injust')).toThrow(RangeError);
    });

    it('refuses relative paths that leave their root', () => {
        for (const unsafe of ['..', '../Nextcloud', 'Break Me/../../etc', '/etc/passwd', '', 'a//b', './a']) {
            expect(LibraryPath.isSafeRelative(unsafe)).toBe(false);
            expect(() => LibraryPath.resolve('/Users/louis/Music/Injust', unsafe)).toThrow(RangeError);
        }
        expect(LibraryPath.isSafeRelative('Break Me/..mix.wav')).toBe(true);
    });

    it('compares NFC and NFD names equal only after normalisation', () => {
        const nfd = '/Users/louis/Nextcloud/Injust/Enregistrements te\u0301le\u0301phones';
        const nfc = '/Users/louis/Nextcloud/Injust/Enregistrements téléphones';
        expect(nfd).not.toBe(nfc);
        expect(LibraryPath.normalize(nfd)).toBe(nfc);
        expect(LibraryPath.isInside(LibraryPath.normalize(`${nfd}/Riff.m4a`), nfc)).toBe(true);
    });

    it('splits names, extensions and parent folders', () => {
        expect(LibraryPath.baseName('/Music/Injust/Break Me.logicx/')).toBe('Break Me.logicx');
        expect(LibraryPath.parent('/Music/Injust/Break Me.logicx')).toBe('/Music/Injust');
        expect(LibraryPath.parent('/Music')).toBe('/');
        expect(LibraryPath.extension('/Music/Mix.WAV')).toBe('wav');
        expect(LibraryPath.extension('/Music/.hidden')).toBe('');
        expect(LibraryPath.stem('/Music/Break Me - Mix 2.wav')).toBe('Break Me - Mix 2');
        expect(LibraryPath.folders('/Music/Injust/Break Me/Mix.wav')).toEqual(['Music', 'Injust', 'Break Me']);
        expect(LibraryPath.join('/', 'Volumes')).toBe('/Volumes');
        expect(LibraryPath.overlaps('/Music/Injust', '/Music')).toBe(true);
        expect(LibraryPath.overlaps('/Music/Injust', '/Nextcloud/Injust')).toBe(false);
    });
});
