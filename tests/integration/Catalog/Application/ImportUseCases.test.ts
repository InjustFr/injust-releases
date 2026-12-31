import { chmodSync, mkdirSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { missing } from '../../../support/FileSystemConditions';
import { LibraryFixture } from '../../../support/LibraryFixture';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';

describe('Import song folders', () => {
    let app: TestKernel;
    let studio: Studio;
    let library: LibraryFixture;

    beforeEach(() => {
        app = TestKernel.boot();
        studio = new Studio(app);
        library = LibraryFixture.build(app.dir.join('home'));
    });

    afterEach(() => {
        chmodSync(join(library.music, 'Old stuff'), 0o755);
        app.close();
    });

    const preview = (folder = library.music) => app.data('preview-song-folder-import', { folder });

    describe('preview-song-folder-import', () => {
        it('classifies the direct subfolders and skips hidden folders and packages (I1, I2, I5)', async ({ skip }) => {
            skip(...missing.ignoredCase);
            const helped = await studio.createSong('She Needs Help');

            const view = await preview(join(app.dir.join('home'), 'music', 'injust'));

            expect([view.folder, view.displayFolder, view.truncated]).toEqual([library.music, '~/Music/Injust', false]);
            expect(
                view.candidates.map((candidate) => [
                    candidate.name,
                    candidate.classification,
                    candidate.title,
                    candidate.selectedByDefault,
                ]),
            ).toEqual([
                ['01 - Album  - I’m not okay', 'collection', 'Album - I’m not okay', false],
                ['Break Me', 'song', 'Break Me', true],
                ['Dark Anger', 'song', 'Dark Anger', true],
                ['Don’t know how to live my life', 'song', 'Don’t know how to live my life', true],
                ['Don’t know how to live my life - mix test', 'variant', 'Don’t know how to live my life - mix test', true],
                ['Old stuff', 'empty', 'Old stuff', false],
                ['She needs help', 'matched', 'She needs help', true],
            ]);
            const [collection, breakMe, darkAnger, , variant, , matched] = view.candidates;
            expect(collection?.songFolders).toBe(2);
            expect(breakMe).toMatchObject({
                path: join(library.music, 'Break Me'),
                song: null,
                variantOf: null,
                logicProject: { name: 'Break Me.logicx', modifiedAt: '2026-03-11T00:00:00.000Z' },
                bounce: { name: 'Break Me - Mix 3.wav', kind: 'mix', version: 3, modifiedAt: '2026-03-09T00:00:00.000Z' },
            });
            expect(darkAnger).toMatchObject({ logicProject: null, bounce: { name: 'Dark Anger idea.m4a', kind: 'demo', version: null } });
            expect(variant?.variantOf).toBe('Don’t know how to live my life');
            expect(matched?.song).toEqual({ id: helped, title: 'She Needs Help' });
        });

        it('lists the folders of a collection when it is previewed on its own', async () => {
            const view = await preview(join(library.music, '01 - Album  - I’m not okay'));
            expect(view.candidates.map((candidate) => [candidate.title, candidate.classification])).toEqual([
                ['Intro', 'song'],
                ['Outro', 'song'],
            ]);
        });

        it('skips the backup folder and reports unreadable folders', async ({ skip }) => {
            skip(...missing.permissions);
            const preferences = app.kernel.preferences.get();
            preferences.backUpInto(library.backup);
            app.kernel.preferences.save(preferences);
            expect((await preview(library.nextcloud)).candidates.map((candidate) => candidate.name)).not.toContain(
                'injust-releases-backup',
            );
            chmodSync(join(library.music, 'Old stuff'), 0o000);
            app.kernel.probe.clear();
            expect((await preview()).candidates.find((candidate) => candidate.name === 'Old stuff')?.classification).toBe('unreadable');
        });

        it('refuses a file or a missing folder', async () => {
            expect(await app.invoke('preview-song-folder-import', { folder: join(library.nextcloud, 'notes.md') })).toMatchObject({
                error: { type: 'library.not_a_directory', params: { name: 'notes.md' } },
            });
            expect(await app.invoke('preview-song-folder-import', { folder: join(library.music, 'Nope') })).toMatchObject({
                error: { type: 'library.not_a_directory', params: { name: 'Nope' } },
            });
        });
    });

    describe('import-song-folders', () => {
        it('creates songs with their folder, newest project and newest bounce, and reports the counts (I3, I4, I6, S3)', async () => {
            const helped = await studio.createSong('She Needs Help');
            await app.data('add-library-root', { path: library.music, name: 'Music' });
            const names = (await preview()).candidates
                .filter((candidate) => candidate.selectedByDefault)
                .map((candidate) => candidate.name);

            const report = await app.data('import-song-folders', { folder: library.music, names: [...names, 'Old stuff'] });

            expect({ ...report, songIds: report.songIds.length, linkIds: report.linkIds.length }).toEqual({
                created: 3,
                matched: 1,
                alreadyImported: 0,
                variants: 1,
                skipped: 1,
                linksAdded: 10,
                failures: [],
                songIds: 3,
                linkIds: 10,
            });
            const songs = (await app.data('list-songs', {})).songs;
            expect(songs.map((song) => [song.title, song.state, song.currentStage?.key, song.currentStage?.status]).sort()).toEqual([
                ['Break Me', 'idea', 'ideation', 'in_progress'],
                ['Dark Anger', 'idea', 'ideation', 'in_progress'],
                ['Don’t know how to live my life', 'idea', 'ideation', 'in_progress'],
                ['She Needs Help', 'idea', 'ideation', 'todo'],
            ]);
            const breakMe = songs.find((song) => song.title === 'Break Me');
            const detail = await studio.song(breakMe?.id ?? '');
            expect(detail.files.map((file) => [file.kind, file.relativePath, file.version])).toEqual([
                ['folder', 'Break Me', null],
                ['logic_project', 'Break Me/Break Me.logicx', null],
                ['mix', 'Break Me/Bounces/Break Me - Mix 3.wav', 3],
            ]);
            expect((await studio.song(helped)).files.map((file) => file.name)).toEqual(['She needs help', 'She needs help.logicx']);
            const dontKnow = songs.find((song) => song.title === 'Don’t know how to live my life');
            expect((await studio.song(dontKnow?.id ?? '')).files.map((file) => [file.name, file.label])).toEqual([
                ['Don’t know how to live my life', null],
                ['Don’t know how to live my life.logicx', null],
                ['Don’t know how to live my life - mix test.logicx', 'Don’t know how to live my life - mix test'],
            ]);
        });

        it('is idempotent: a second run creates and links nothing (I3)', async () => {
            const names = (await preview()).candidates
                .filter((candidate) => candidate.selectedByDefault)
                .map((candidate) => candidate.name);
            await app.data('import-song-folders', { folder: library.music, names });
            const again = await preview();
            expect(
                again.candidates.filter((candidate) => candidate.classification === 'already_imported').map((candidate) => candidate.name),
            ).toEqual([
                'Break Me',
                'Dark Anger',
                'Don’t know how to live my life',
                'Don’t know how to live my life - mix test',
                'She needs help',
            ]);
            const report = await app.data('import-song-folders', {
                folder: library.music,
                names: again.candidates.map((candidate) => candidate.name),
            });
            expect(report).toMatchObject({
                created: 0,
                matched: 0,
                alreadyImported: 5,
                variants: 0,
                skipped: 2,
                linksAdded: 0,
                songIds: [],
                linkIds: [],
            });
            expect((await app.data('list-songs', {})).songs).toHaveLength(4);
        });

        it('links a variant to a base song imported earlier, and reports a variant without its base', async () => {
            await app.data('import-song-folders', { folder: library.music, names: ['Don’t know how to live my life - mix test'] });
            expect((await app.data('list-songs', {})).songs).toEqual([]);
            const lonely = await app.data('import-song-folders', {
                folder: library.music,
                names: ['Don’t know how to live my life - mix test'],
            });
            expect(lonely.failures).toEqual([{ name: 'Don’t know how to live my life - mix test', reason: 'no_base_song' }]);
            await app.data('import-song-folders', { folder: library.music, names: ['Don’t know how to live my life'] });
            const report = await app.data('import-song-folders', {
                folder: library.music,
                names: ['Don’t know how to live my life - mix test'],
            });
            expect(report).toMatchObject({ variants: 1, linksAdded: 1, failures: [] });
        });

        it('links the file a symlinked bounce points to, and never a file of another type behind an audio name (I4, F1)', async () => {
            const bounces = join(library.music, 'Break Me', 'Bounces');
            mkdirSync(app.dir.join('home', 'private'));
            const diary = app.dir.join('home', 'private', 'diary.txt');
            writeFileSync(diary, 'SECRET DIARY CONTENTS');
            renameSync(join(bounces, 'Break Me - Mix 3.wav'), app.dir.join('home', 'private', 'real mix.wav'));
            symlinkSync(diary, join(bounces, 'Break Me - Mix 3.wav'));
            const report = await app.data('import-song-folders', { folder: library.music, names: ['Break Me', 'Dark Anger'] });
            const songs = (await app.data('list-songs', {})).songs;
            const breakMe = await studio.song(songs.find((song) => song.title === 'Break Me')?.id ?? '');
            expect(breakMe.files.map((file) => file.kind)).toEqual(['folder', 'logic_project']);
            expect(breakMe.files.some((file) => file.absolutePath.includes('diary'))).toBe(false);
            expect(report.linksAdded).toBe(4);
        });

        it('stores the real path of a bounce reached through a symbolic link', async () => {
            const bounces = join(library.music, 'Break Me', 'Bounces');
            const real = app.dir.join('home', 'Elsewhere', 'Break Me - Mix 3.wav');
            mkdirSync(app.dir.join('home', 'Elsewhere'));
            renameSync(join(bounces, 'Break Me - Mix 3.wav'), real);
            symlinkSync(real, join(bounces, 'Break Me - Mix 3.wav'));
            await app.data('import-song-folders', { folder: library.music, names: ['Break Me'] });
            const song = (await app.data('list-songs', {})).songs[0]?.id ?? '';
            expect((await studio.song(song)).files.map((file) => [file.kind, file.absolutePath])).toEqual([
                ['folder', join(library.music, 'Break Me')],
                ['logic_project', join(library.music, 'Break Me', 'Break Me.logicx')],
                ['mix', real],
            ]);
        });

        it('lists unreadable folders as failures without stopping (I6)', async ({ skip }) => {
            skip(...missing.permissions);
            chmodSync(join(library.music, 'Old stuff'), 0o000);
            const report = await app.data('import-song-folders', { folder: library.music, names: ['Old stuff', 'Dark Anger'] });
            expect(report).toMatchObject({ created: 1, failures: [{ name: 'Old stuff', reason: 'unreadable' }] });
        });

        it('validates its payload', async () => {
            expect(
                await app.invoke('import-song-folders', { folder: library.music, names: Array.from({ length: 501 }, () => 'x') }),
            ).toMatchObject({
                error: { type: 'validation', violations: [{ path: 'names', key: 'too_many' }] },
            });
        });
    });

    describe('undo-song-folder-import', () => {
        it('deletes the songs an import created and the links it added to existing songs, and nothing else', async () => {
            const helped = await studio.createSong('She Needs Help');
            const kept = await studio.createSong('Written by hand');
            const names = (await preview()).candidates
                .filter((candidate) => candidate.selectedByDefault)
                .map((candidate) => candidate.name);
            const report = await app.data('import-song-folders', { folder: library.music, names });
            expect(report.songIds).toHaveLength(3);
            expect((await studio.song(helped)).files).toHaveLength(2);

            expect(await app.data('undo-song-folder-import', { songIds: report.songIds, linkIds: report.linkIds })).toBeNull();

            const songs = (await app.data('list-songs', {})).songs;
            expect(songs.map((song) => song.id).sort()).toEqual([helped, kept].sort());
            expect((await studio.song(helped)).files).toEqual([]);
            const again = await preview();
            expect(again.candidates.filter((candidate) => candidate.classification === 'already_imported')).toEqual([]);
        });

        it('takes the songs off the releases they were added to since, and skips what is already gone', async () => {
            const report = await app.data('import-song-folders', { folder: library.music, names: ['Dark Anger', 'Break Me'] });
            const [first = '', second = ''] = report.songIds;
            const release = await app.data('create-release', { title: 'Untitled EP', type: 'ep', releaseOn: null, tone: null });
            await app.data('add-track', { releaseId: release.id, songId: first });
            await app.data('delete-song', { id: second });

            await app.data('undo-song-folder-import', { songIds: report.songIds, linkIds: report.linkIds });

            expect((await app.data('list-songs', {})).songs).toEqual([]);
            expect((await app.data('show-release', { id: release.id })).tracks).toEqual([]);
        });

        it('validates its payload', async () => {
            expect(await app.invoke('undo-song-folder-import', { songIds: ['not an id'], linkIds: [] })).toMatchObject({
                ok: false,
                error: { type: 'validation' },
            });
            expect(await app.invoke('undo-song-folder-import', { songIds: [] })).toMatchObject({
                ok: false,
                error: { type: 'validation' },
            });
        });
    });
});
