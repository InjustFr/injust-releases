import { describe, expect, it } from 'vitest';
import { FileType, FileTypes } from '../../../../src/main/Domain/Library/FileType';

describe('FileType (F9, F10)', () => {
    it.each([
        ['/Music/Injust/Break Me/Bounces/Break Me - Mix 2.wav', 'audio/wav'],
        ['/Music/a.MP3', 'audio/mpeg'],
        ['/Music/a.m4a', 'audio/mp4'],
        ['/Music/a.aac', 'audio/aac'],
        ['/Music/a.flac', 'audio/flac'],
        ['/Music/a.ogg', 'audio/ogg'],
        ['/Music/a.opus', 'audio/ogg'],
    ])('plays %s as %s', (path, contentType) => {
        expect(FileTypes.of(path, false)).toEqual({
            type: FileType.Audio,
            playable: true,
            previewable: false,
            openable: true,
            contentType,
        });
    });

    it.each(['a.aif', 'a.AIFF', 'a.aifc', 'a.caf'])('opens %s without playing it', (name) => {
        expect(FileTypes.of(`/Music/${name}`, false)).toEqual({
            type: FileType.Audio,
            playable: false,
            previewable: false,
            openable: true,
            contentType: null,
        });
    });

    it.each([
        ['cover.png', 'image/png'],
        ['cover.JPG', 'image/jpeg'],
        ['cover.jpeg', 'image/jpeg'],
        ['cover.webp', 'image/webp'],
        ['cover.gif', 'image/gif'],
    ])('previews %s as %s', (name, contentType) => {
        expect(FileTypes.of(`/Nextcloud/${name}`, false)).toEqual({
            type: FileType.Image,
            playable: false,
            previewable: true,
            openable: true,
            contentType,
        });
    });

    it.each([
        ['artwork.xcf', FileType.ImageOther],
        ['photo.tiff', FileType.ImageOther],
        ['raw.CR3', FileType.ImageOther],
        ['lyrics.md', FileType.Markdown],
        ['notes.pdf', FileType.Document],
        ['budget.numbers', FileType.Spreadsheet],
        ['drums.mid', FileType.Midi],
    ])('opens %s as %s', (name, type) => {
        expect(FileTypes.of(`/Nextcloud/${name}`, false)).toMatchObject({ type, playable: false, previewable: false, openable: true });
    });

    it.each(['take.mp4', 'Chorus.MOV', 'loop.m4v'])(
        'F10 opens the video %s in its app, never plays or previews it in the window',
        (name) => {
            expect(FileTypes.of(`/Nextcloud/Rushes/${name}`, false)).toEqual({
                type: FileType.Video,
                playable: false,
                previewable: false,
                openable: true,
                contentType: null,
            });
        },
    );

    it('opens folders and Logic projects, never code packages', () => {
        expect(FileTypes.of('/Music/Injust/Break Me', true)).toMatchObject({ type: FileType.Folder, openable: true });
        expect(FileTypes.of('/Music/Injust/Break Me/Break Me.logicx', true)).toMatchObject({ type: FileType.LogicProject, openable: true });
        for (const name of ['Tool.app', 'Plugin.vst3', 'Thing.prefPane', 'Setup.pkg']) {
            expect(FileTypes.of(`/Applications/${name}`, true), name).toMatchObject({ type: FileType.Other, openable: false });
        }
    });

    it('refuses unknown files, scripts and names without an extension', () => {
        for (const name of ['run.command', 'install.sh', 'README', '.hidden', 'Song.logicx']) {
            expect(FileTypes.of(`/Music/${name}`, false), name).toMatchObject({ type: FileType.Other, openable: false, contentType: null });
        }
    });
});

describe('packages', () => {
    it.each(['Break Me.logicx', 'Song.band', 'Tool.app', 'Plugin.vst3', 'Old.pages', 'Loop.BUNDLE'])('treats %s as a package', (name) => {
        expect(FileTypes.isPackage(name)).toBe(true);
    });

    it.each(['Break Me', 'Bounces', 'Mix.wav', 'Audio Files'])('treats %s as an ordinary name', (name) => {
        expect(FileTypes.isPackage(name)).toBe(false);
    });
});
