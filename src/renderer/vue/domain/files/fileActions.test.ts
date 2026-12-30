import { describe, expect, it } from 'vitest';
import { FileQuestionMark, Film } from '@lucide/vue';
import { fileLink } from '../../testing/fixtures';
import { kindIcon } from '../../presentation/files/kindIcon';
import { crumbs, fileMenu, fileNote, fileStateOf, leadOf, linkTitle, middleTruncate, openLabelKey, primaryAction } from './fileActions';

describe('file actions', () => {
    it('picks one visible action per file type', () => {
        expect(primaryAction(fileLink())).toBe('play');
        expect(primaryAction(fileLink({ name: 'SNH mix 1.aif', playable: false }))).toBe('open-default');
        expect(primaryAction(fileLink({ fileType: 'logic_project', opensWith: 'logic', playable: false }))).toBe('open-logic');
        expect(primaryAction(fileLink({ fileType: 'folder', kind: 'folder', playable: false, openable: false }))).toBe('show-in-finder');
        expect(primaryAction(fileLink({ fileType: 'markdown', opensWith: 'obsidian', playable: false }))).toBe('open-obsidian');
        expect(primaryAction(fileLink({ fileType: 'markdown', playable: false }))).toBe('open');
        expect(primaryAction(fileLink({ fileType: 'image', previewable: true, playable: false }))).toBe('show-in-finder');
        expect(primaryAction(fileLink({ fileType: 'image_other', name: 'cover v4.xcf', playable: false }))).toBe('open-default');
        expect(primaryAction(fileLink({ fileType: 'video', kind: 'visual', name: 'take 3.mp4', playable: false }))).toBe('open-default');
        expect(primaryAction(fileLink({ fileType: 'document', playable: false }))).toBe('open');
        expect(primaryAction(fileLink({ fileType: 'other', name: 'run.command', playable: false, openable: false }))).toBe(
            'show-in-finder',
        );
        expect(primaryAction(fileLink({ missing: true }))).toBe('locate');
    });

    it('leads with the disc for audio, a preview button for images that exist, and the type tile otherwise (§10.16)', () => {
        expect(leadOf(fileLink())).toBe('disc');
        expect(leadOf(fileLink({ missing: true }))).toBe('disc');
        expect(leadOf(fileLink({ fileType: 'image', previewable: true, playable: false }))).toBe('preview');
        expect(leadOf(fileLink({ fileType: 'image', previewable: true, playable: false, missing: true }))).toBe('tile');
        expect(leadOf(fileLink({ fileType: 'image_other', name: 'cover v4.xcf', playable: false }))).toBe('tile');
        expect(leadOf(fileLink({ fileType: 'video', kind: 'visual', name: 'take 3.mp4', playable: false }))).toBe('tile');
        expect(kindIcon({ kind: 'visual', fileType: 'video', missing: false })).toBe(Film);
        expect(kindIcon({ kind: 'visual', fileType: 'video', missing: true })).toBe(FileQuestionMark);
    });

    it('names the open action after the app that opens the file', () => {
        expect(openLabelKey(fileLink({ opensWith: 'logic' }))).toBe('common.openLogic');
        expect(openLabelKey(fileLink({ opensWith: 'obsidian' }))).toBe('common.openObsidian');
        expect(openLabelKey(fileLink({ playable: false }))).toBe('common.openDefault');
        expect(openLabelKey(fileLink({ fileType: 'document' }))).toBe('common.open');
        expect(openLabelKey(fileLink({ fileType: 'video' }))).toBe('common.openDefault');
    });

    it('explains files that cannot be played or previewed here', () => {
        expect(fileNote(fileLink({ name: 'SNH mix 1.aif', playable: false }))).toEqual({ key: 'files.aiff' });
        expect(fileNote(fileLink({ name: 'Take.caf', playable: false }))).toEqual({ key: 'files.caf' });
        expect(fileNote(fileLink({ fileType: 'image_other', name: 'cover v4.xcf' }))).toEqual({ key: 'files.noPreview', type: 'gimp' });
        expect(fileNote(fileLink({ fileType: 'image_other', name: 'P1000123.RW2' }))).toEqual({ key: 'files.noPreview', type: 'raw' });
        expect(fileNote(fileLink({ fileType: 'video', name: 'take 3.mov' }))).toEqual({ key: 'files.noPreview', type: 'video' });
        expect(fileNote(fileLink())).toBeNull();
    });

    it('lists the menu in the documented order', () => {
        expect(fileMenu(fileLink())).toEqual([
            'play',
            'play-as-b',
            'compare',
            'open-file',
            'show-in-finder',
            'copy-path',
            'mark-final',
            'attach-stage',
            'change-kind',
            'rename',
            'set-version',
            'separator',
            'unlink',
        ]);
        expect(
            fileMenu(
                fileLink({
                    kind: 'artwork',
                    fileType: 'image',
                    playable: false,
                    previewable: true,
                    target: { type: 'release', id: 'ep' },
                    root: null,
                }),
            ),
        ).toEqual([
            'open-file',
            'show-in-finder',
            'copy-path',
            'use-as-artwork',
            'change-kind',
            'rename',
            'add-folder-to-library',
            'separator',
            'unlink',
        ]);
        expect(fileMenu(fileLink({ missing: true, kind: 'mix', target: { type: 'stage', id: 'mixing' } }))).toEqual([
            'locate',
            'copy-path',
            'attach-song',
            'change-kind',
            'rename',
            'set-version',
            'separator',
            'unlink',
        ]);
    });

    it('gives each file its state', () => {
        expect(fileStateOf(fileLink(), false, false)).toBe('ok');
        expect(fileStateOf(fileLink(), true, false)).toBe('playing');
        expect(fileStateOf(fileLink(), false, true)).toBe('loading');
        expect(fileStateOf(fileLink({ missing: true }), true, false)).toBe('missing');
    });

    it('shortens names in the middle and writes paths as crumbs from the library folder', () => {
        expect(middleTruncate('Break me_Master02.wav', 18)).toBe('Break me_…er02.wav');
        expect(middleTruncate('short.wav', 18)).toBe('short.wav');
        expect(Array.from(middleTruncate('Break me_Master02.wav', 18))).toHaveLength(18);
        expect(crumbs(fileLink())).toEqual(['Music', 'Break me', 'Break me_Master02.wav']);
        expect(crumbs(fileLink({ root: null, relativePath: null, displayPath: '~/Desktop/take.wav' }))).toEqual([
            '~',
            'Desktop',
            'take.wav',
        ]);
    });

    it('names a link by its label, its kind and version, or its file name', () => {
        expect(linkTitle({ label: 'Radio edit', kind: 'master', version: 2, name: 'x.wav' })).toBe('Radio edit');
        expect(linkTitle({ label: null, kind: 'master', version: 2, name: 'x.wav' })).toEqual({ key: 'files.label.master', n: 2 });
        expect(linkTitle({ label: null, kind: 'stems', version: 2, name: 'stems.zip' })).toBe('stems.zip');
    });
});
