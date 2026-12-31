import { mkdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FileLinkView, LinkReportView } from '../../../../src/contract/views';
import { missing } from '../../../support/FileSystemConditions';
import { AudioFixtures } from '../../../support/AudioFixtures';
import { CatalogRows } from '../../../support/CatalogRows';
import { LibraryFixture } from '../../../support/LibraryFixture';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';

const UNKNOWN_ID = '01J9ZQ3W4X5Y6Z7A8B9C0D1E2F';

describe('Library use cases', () => {
    let app: TestKernel;
    let studio: Studio;
    let rows: CatalogRows;
    let library: LibraryFixture;

    const link = async (target: { type: string; id: string }, paths: string[], kind: string | null = null): Promise<LinkReportView> =>
        app.data('link-files', { target, paths, kind });

    const linkOne = async (target: { type: string; id: string }, path: string, kind: string | null = null): Promise<FileLinkView> => {
        const report = await link(target, [path], kind);
        const [linked] = report.linked;
        if (linked === undefined) {
            throw new Error(`Not linked: ${JSON.stringify(report.skipped)}`);
        }
        return linked;
    };

    const addRoot = (path: string, name: string) => app.data('add-library-root', { path, name });

    beforeEach(() => {
        app = TestKernel.boot();
        studio = new Studio(app);
        rows = new CatalogRows(app.kernel.database);
        library = LibraryFixture.build(app.dir.join('home'));
    });

    afterEach(() => {
        app.close();
    });

    describe('show-library', () => {
        it('suggests the Music and Nextcloud folders of the home folder on first run (L5)', async () => {
            expect(await app.data('show-library', {})).toEqual({
                roots: [],
                suggestedRoots: [
                    { name: 'Music', path: library.music, displayPath: '~/Music/Injust' },
                    { name: 'Nextcloud', path: library.nextcloud, displayPath: '~/Nextcloud/Injust' },
                ],
                outsideRoots: { count: 0, missing: 0 },
            });
        });

        it('stops suggesting a folder once it is in the library, and counts links per root', async () => {
            const song = await studio.createSong('Break Me');
            await addRoot(library.music, 'Music');
            await link({ type: 'song', id: song }, [
                join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 2.wav'),
                join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav'),
                join(library.nextcloud, 'notes.md'),
            ]);
            rmSync(join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 2.wav'));
            app.kernel.probe.clear();
            const view = await app.data('show-library', {});
            expect(view.roots).toEqual([
                {
                    id: view.roots[0]?.id,
                    name: 'Music',
                    path: library.music,
                    displayPath: '~/Music/Injust',
                    exists: true,
                    linkCount: 2,
                    missingCount: 1,
                },
            ]);
            expect(view.suggestedRoots.map((root) => root.name)).toEqual(['Nextcloud']);
            expect(view.outsideRoots).toEqual({ count: 1, missing: 0 });
        });

        it('suggests nothing when the folders do not exist', async () => {
            rmSync(library.home, { recursive: true });
            expect((await app.data('show-library', {})).suggestedRoots).toEqual([]);
        });
    });

    describe('add-library-root', () => {
        it('stores the real path on disk, whatever the case of the input (F5)', async ({ skip }) => {
            skip(...missing.ignoredCase);
            const view = await addRoot(join(app.dir.join('home'), 'music', 'INJUST'), '  Music ');
            expect(view.roots.map((root) => [root.name, root.path])).toEqual([['Music', library.music]]);
        });

        it('stores names that are NFD on disk in NFC (F5)', async ({ skip }) => {
            skip(...missing.ignoredUnicodeForm);
            const view = await addRoot(join(library.nextcloud, 'Enregistrements téléphones'), 'Mémos');
            expect(view.roots[0]?.path).toBe(join(library.nextcloud, 'Enregistrements téléphones'));
            expect(view.roots[0]?.path.normalize('NFC')).toBe(view.roots[0]?.path);
        });

        it('refuses duplicates, overlapping folders and files (L1)', async () => {
            await addRoot(library.music, 'Music');
            const refusals = [
                [{ path: library.nextcloud, name: 'music' }, 'library.duplicate_name', { name: 'music' }],
                [{ path: library.music, name: 'Studio' }, 'library.duplicate_path', { path: library.music }],
                [{ path: join(library.music, 'Break Me'), name: 'Break Me' }, 'library.nested_root', { other: 'Music' }],
                [{ path: join(app.dir.join('home'), 'Music'), name: 'All music' }, 'library.nested_root', { other: 'Music' }],
                [{ path: join(library.nextcloud, 'notes.md'), name: 'Notes' }, 'library.not_a_directory', { name: 'notes.md' }],
                [{ path: join(library.nextcloud, 'Gone'), name: 'Gone' }, 'library.not_a_directory', { name: 'Gone' }],
            ] as const;
            for (const [request, type, params] of refusals) {
                expect(await app.invoke('add-library-root', request)).toEqual({ ok: false, error: { type, params, violations: [] } });
            }
            expect(await app.invoke('add-library-root', { path: library.nextcloud, name: '  ' })).toMatchObject({
                ok: false,
                error: { type: 'validation', violations: [{ path: 'name', key: 'required' }] },
            });
            expect(await app.invoke('add-library-root', { path: 'Nextcloud/Injust', name: 'Nextcloud' })).toMatchObject({
                ok: false,
                error: { type: 'validation', violations: [{ path: 'path', key: 'invalid_path' }] },
            });
            expect((await app.data('show-library', {})).roots).toHaveLength(1);
        });

        it('turns absolute links inside the new folder into links relative to it (L3)', async () => {
            const song = await studio.createSong('Break Me');
            const inside = await linkOne(
                { type: 'song', id: song },
                join(library.nextcloud, 'wetransfer_break-me_master02', 'Break me_Master02.wav'),
            );
            const outside = await linkOne({ type: 'song', id: song }, join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav'));
            expect([inside.root, inside.relativePath]).toEqual([null, null]);
            const view = await addRoot(library.nextcloud, 'Nextcloud');
            const detail = await studio.song(song);
            const master = detail.masters[0];
            expect(master).toMatchObject({
                id: inside.id,
                root: { id: view.roots[0]?.id, name: 'Nextcloud' },
                relativePath: 'wetransfer_break-me_master02/Break me_Master02.wav',
                absolutePath: inside.absolutePath,
                missing: false,
            });
            expect(detail.files.find((file) => file.id === outside.id)?.root).toBeNull();
            expect(rows.count('file_links')).toBe(2);
            expect(
                app.kernel.database.get('SELECT root_id IS NOT NULL AS rooted, absolute_path FROM file_links WHERE id = :id', {
                    id: inside.id,
                }),
            ).toEqual({
                rooted: 1,
                absolute_path: null,
            });
        });
    });

    describe('rename-library-root', () => {
        it('renames, refusing a name already taken', async () => {
            await addRoot(library.music, 'Music');
            const view = await addRoot(library.nextcloud, 'Nextcloud');
            const id = view.roots[1]?.id ?? '';
            expect((await app.data('rename-library-root', { id, name: 'Cloud' })).roots.map((root) => root.name)).toEqual([
                'Music',
                'Cloud',
            ]);
            expect(await app.invoke('rename-library-root', { id, name: 'MUSIC' })).toMatchObject({
                ok: false,
                error: { type: 'library.duplicate_name' },
            });
            expect(await app.invoke('rename-library-root', { id: UNKNOWN_ID, name: 'Other' })).toMatchObject({
                ok: false,
                error: { type: 'shared.not_found.root' },
            });
        });
    });

    describe('move-library-root', () => {
        it('re-points every link of the folder by changing one row (L2)', async () => {
            const song = await studio.createSong('Break Me');
            const view = await addRoot(library.music, 'Music');
            const id = view.roots[0]?.id ?? '';
            await link({ type: 'song', id: song }, [
                join(library.music, 'Break Me', 'Break Me.logicx'),
                join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav'),
            ]);
            const before = app.kernel.database.all('SELECT id, root_id, relative_path FROM file_links ORDER BY id');
            const moved = join(app.dir.join('home'), 'Moved Injust');
            renameSync(library.music, moved);
            app.kernel.probe.clear();
            expect((await studio.song(song)).files.map((file) => file.missing)).toEqual([true, true]);
            expect((await app.data('show-library', {})).roots[0]).toMatchObject({ exists: false, linkCount: 2, missingCount: 2 });

            const after = await app.data('move-library-root', { id, path: moved });

            expect(after.roots[0]).toMatchObject({ path: moved, exists: true, linkCount: 2, missingCount: 0 });
            expect(app.kernel.database.all('SELECT id, root_id, relative_path FROM file_links ORDER BY id')).toEqual(before);
            const files = (await studio.song(song)).files;
            expect(files.map((file) => [file.absolutePath, file.missing])).toEqual([
                [join(moved, 'Break Me', 'Break Me.logicx'), false],
                [join(moved, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav'), false],
            ]);
        });

        it('refuses a file, a missing folder and an overlap with another root', async () => {
            await addRoot(library.music, 'Music');
            const view = await addRoot(library.nextcloud, 'Nextcloud');
            const id = view.roots[1]?.id ?? '';
            expect(await app.invoke('move-library-root', { id, path: join(library.nextcloud, 'notes.md') })).toMatchObject({
                error: { type: 'library.not_a_directory', params: { name: 'notes.md' } },
            });
            expect(await app.invoke('move-library-root', { id, path: join(library.music, 'Break Me') })).toMatchObject({
                error: { type: 'library.nested_root', params: { other: 'Music' } },
            });
            expect((await app.data('move-library-root', { id, path: library.nextcloud })).roots[1]?.path).toBe(library.nextcloud);
        });
    });

    describe('remove-library-root', () => {
        it('stores the full path of its links and removes nothing else (L4)', async () => {
            const song = await studio.createSong('Break Me');
            const view = await addRoot(library.music, 'Music');
            const mix = await linkOne({ type: 'song', id: song }, join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav'));
            expect(mix.relativePath).toBe('Break Me/Bounces/Break Me - Mix 3.wav');

            const after = await app.data('remove-library-root', { id: view.roots[0]?.id });

            expect(after.roots).toEqual([]);
            expect(after.outsideRoots).toEqual({ count: 1, missing: 0 });
            expect((await studio.song(song)).files[0]).toMatchObject({
                id: mix.id,
                root: null,
                relativePath: null,
                absolutePath: mix.absolutePath,
                missing: false,
            });
        });
    });

    describe('link-files', () => {
        it('links files, folders and packages with inferred kinds and versions (F4, S8)', async ({ skip }) => {
            skip(...missing.ignoredUnicodeForm);
            const song = await studio.createSong('Break Me');
            await addRoot(library.music, 'Music');
            const breakMe = join(library.music, 'Break Me');
            const report = await link({ type: 'song', id: song }, [
                breakMe,
                join(breakMe, 'Break Me.logicx'),
                join(breakMe, 'Bounces', 'Break Me - Mix 3.wav'),
                join(library.nextcloud, 'wetransfer_break-me_master02', 'Break me_Master02.wav'),
                join(library.nextcloud, 'Enregistrements téléphones', 'Enregistrement 2026-03-14.m4a'),
                join(library.nextcloud, 'Darkest Memories Release', 'Artwork Darkest Memories v2.png'),
            ]);
            expect(report.skipped).toEqual([]);
            expect(
                report.linked.map((file) => [file.name, file.kind, file.version, file.fileType, file.isDirectory, file.opensWith]),
            ).toEqual([
                ['Break Me', 'folder', null, 'folder', true, 'default'],
                ['Break Me.logicx', 'logic_project', null, 'logic_project', true, 'logic'],
                ['Break Me - Mix 3.wav', 'mix', 3, 'audio', false, 'default'],
                ['Break me_Master02.wav', 'master', 2, 'audio', false, 'default'],
                ['Enregistrement 2026-03-14.m4a', 'voice_memo', null, 'audio', false, 'default'],
                ['Artwork Darkest Memories v2.png', 'other', null, 'image', false, 'default'],
            ]);
            const mix = report.linked[2];
            expect(mix).toMatchObject({
                label: null,
                displayPath: '~/Music/Injust/Break Me/Bounces/Break Me - Mix 3.wav',
                root: { name: 'Music' },
                relativePath: 'Break Me/Bounces/Break Me - Mix 3.wav',
                missing: false,
                sizeBytes: 176_444,
                modifiedAt: '2026-03-09T00:00:00.000Z',
                playable: true,
                previewable: false,
                openable: true,
                final: false,
                target: { type: 'song', id: song },
                addedAt: '2026-10-08T07:00:00.000Z',
            });
            expect(report.linked[1]?.modifiedAt).toBe('2026-03-11T00:00:00.000Z');
            expect(report.linked[4]?.absolutePath).toBe(
                join(library.nextcloud, 'Enregistrements téléphones', 'Enregistrement 2026-03-14.m4a'),
            );
        });

        it('links to stages, releases and plan steps, falling back to other when the kind is not allowed (F3, F4)', async () => {
            const song = await studio.createSong('Break Me');
            const mastering = await studio.stage(song, 'mastering');
            const release = await studio.createRelease('Darkest Memories', 'single', '2026-11-27');
            const step = await studio.planStep(release, 'artwork_ready');
            const master = join(library.nextcloud, 'wetransfer_break-me_master02', 'Break me_Master02.wav');
            const artwork = join(library.nextcloud, 'Darkest Memories Release', 'Artwork Darkest Memories v2.png');
            expect((await linkOne({ type: 'stage', id: mastering.id }, master)).kind).toBe('other');
            expect((await linkOne({ type: 'release', id: release }, artwork)).kind).toBe('artwork');
            expect((await linkOne({ type: 'plan_step', id: step.id }, artwork)).kind).toBe('artwork');
            expect((await linkOne({ type: 'release', id: release }, join(library.nextcloud, 'Darkest Memories Release'))).kind).toBe(
                'folder',
            );
            const detail = await studio.release(release);
            expect(detail.files.map((file) => file.kind)).toEqual(['artwork', 'folder']);
            expect(detail.plan.steps.find((candidate) => candidate.id === step.id)?.files.map((file) => file.name)).toEqual([
                'Artwork Darkest Memories v2.png',
            ]);
            expect((await studio.stage(song, 'mastering')).files.map((file) => file.name)).toEqual(['Break me_Master02.wav']);
        });

        it('honours an explicit kind and refuses one the target does not take (F3)', async () => {
            const song = await studio.createSong('Break Me');
            const mixing = await studio.stage(song, 'mixing');
            const wav = join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav');
            expect((await linkOne({ type: 'song', id: song }, wav, 'master')).version).toBe(3);
            expect(await app.invoke('link-files', { target: { type: 'stage', id: mixing.id }, paths: [wav], kind: 'master' })).toEqual({
                ok: false,
                error: { type: 'file.kind_not_allowed', params: { kind: 'master', target: 'stage' }, violations: [] },
            });
        });

        it('skips files already linked to the target and paths that are not found (F6)', async ({ skip }) => {
            skip(...missing.ignoredCase);
            const song = await studio.createSong('Break Me');
            const other = await studio.createSong('Dark Anger');
            const wav = join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav');
            await linkOne({ type: 'song', id: song }, wav);
            const report = await link({ type: 'song', id: song }, [
                wav,
                join(library.music, 'Gone.wav'),
                join(library.music, 'break me', 'BOUNCES', 'Break Me - Mix 3.wav'),
            ]);
            expect(report).toEqual({
                linked: [],
                skipped: [
                    { path: wav, reason: 'already_linked' },
                    { path: join(library.music, 'Gone.wav'), reason: 'not_found' },
                    { path: wav, reason: 'already_linked' },
                ],
            });
            expect((await link({ type: 'song', id: other }, [wav])).linked).toHaveLength(1);
            expect(rows.count('file_links')).toBe(2);
        });

        it('refuses unknown targets and empty or oversized path lists', async () => {
            const wav = join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav');
            expect(await app.invoke('link-files', { target: { type: 'song', id: UNKNOWN_ID }, paths: [wav], kind: null })).toMatchObject({
                error: { type: 'shared.not_found.song' },
            });
            expect(
                await app.invoke('link-files', { target: { type: 'plan_step', id: UNKNOWN_ID }, paths: [wav], kind: null }),
            ).toMatchObject({
                error: { type: 'shared.not_found.step' },
            });
            expect(await app.invoke('link-files', { target: { type: 'song', id: UNKNOWN_ID }, paths: [], kind: null })).toMatchObject({
                error: { type: 'validation', violations: [{ path: 'paths', key: 'required' }] },
            });
            const many = Array.from({ length: 201 }, (_, index) => `/tmp/${String(index)}.wav`);
            expect(await app.invoke('link-files', { target: { type: 'song', id: UNKNOWN_ID }, paths: many, kind: null })).toMatchObject({
                error: { type: 'validation', violations: [{ path: 'paths', key: 'too_many' }] },
            });
            expect(await app.invoke('link-files', { target: { type: 'album', id: UNKNOWN_ID }, paths: [wav], kind: null })).toMatchObject({
                error: { type: 'validation', violations: [{ path: 'target.type', key: 'invalid_choice' }] },
            });
        });

        it('lists masters by version, flags the final one, and keeps stage links on their stage (S7, S8)', async () => {
            const song = await studio.createSong('Break Me');
            const mixing = await studio.stage(song, 'mixing');
            const folder = join(library.nextcloud, 'Masters');
            const one = AudioFixtures.silentWav(join(folder, 'Break Me - Master 1.wav'));
            const three = AudioFixtures.silentWav(join(folder, 'Break Me - Master 3.wav'));
            const unnumbered = AudioFixtures.silentWav(join(folder, 'Break Me master.wav'));
            await link({ type: 'song', id: song }, [one, three, unnumbered]);
            app.clock.advance(1000);
            const two = await linkOne({ type: 'song', id: song }, AudioFixtures.silentWav(join(folder, 'Break Me - Master 2.wav')));
            await linkOne({ type: 'stage', id: mixing.id }, join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav'));
            await linkOne({ type: 'song', id: song }, join(library.music, 'Break Me', 'Break Me.logicx'));
            await app.data('choose-final-master', { songId: song, linkId: two.id });

            const detail = await studio.song(song);

            expect(detail.masters.map((master) => [master.name, master.version, master.final])).toEqual([
                ['Break Me - Master 3.wav', 3, false],
                ['Break Me - Master 2.wav', 2, true],
                ['Break Me - Master 1.wav', 1, false],
                ['Break Me master.wav', null, false],
            ]);
            expect(detail.files.map((file) => file.name)).toEqual(['Break Me.logicx']);
            expect(detail.stages.find((stage) => stage.key === 'mixing')?.files.map((file) => file.name)).toEqual(['Break Me - Mix 3.wav']);
            expect(detail.finalMasterId).toBe(two.id);
        });
    });

    describe('missing files', () => {
        it('flags a file that is gone once the probe is refreshed, and keeps the link (F7)', async () => {
            const song = await studio.createSong('Break Me');
            const wav = AudioFixtures.silentWav(join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 4.wav'));
            await linkOne({ type: 'song', id: song }, wav);
            rmSync(wav);
            expect((await studio.song(song)).files[0]?.missing).toBe(false);
            app.kernel.probe.clear();
            expect((await studio.song(song)).files[0]).toMatchObject({ missing: true, sizeBytes: null, modifiedAt: null });
            expect(rows.count('file_links')).toBe(1);
        });
    });

    describe('relink-file', () => {
        it('points the link to another path and keeps its kind, label, version and target (F8)', async () => {
            const song = await studio.createSong('Break Me');
            await addRoot(library.music, 'Music');
            const old = AudioFixtures.silentWav(join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 5.wav'));
            const mix = await linkOne({ type: 'song', id: song }, old);
            await app.data('edit-file-link', { linkId: mix.id, label: 'Loud mix', kind: 'mix', version: 5 });
            rmSync(old);
            const moved = AudioFixtures.silentWav(join(library.nextcloud, 'Archive', 'Break Me - Mix 5.wav'));

            const relinked = await app.data('relink-file', { linkId: mix.id, path: moved });

            expect(relinked).toMatchObject({
                id: mix.id,
                kind: 'mix',
                label: 'Loud mix',
                version: 5,
                target: { type: 'song', id: song },
                absolutePath: moved,
                root: null,
                missing: false,
            });
        });

        it('R7 clears the cover when it is relinked to a file that is no longer a previewable image, or to a folder', async () => {
            const release = await studio.createRelease('Darkest Memories', 'single');
            const folder = join(library.nextcloud, 'Darkest Memories Release');
            const psd = join(folder, 'Artwork.psd');
            writeFileSync(psd, 'psd');
            for (const path of [psd, folder]) {
                const cover = await linkOne({ type: 'release', id: release }, join(folder, 'Artwork Darkest Memories v2.png'));
                await app.data('choose-cover', { releaseId: release, linkId: cover.id });
                await app.data('relink-file', { linkId: cover.id, path });
                expect((await studio.release(release)).coverLinkId).toBeNull();
                expect(rows.coverLinkId(release)).toBeNull();
                await app.data('unlink-file', { linkId: cover.id });
            }
            const png = await linkOne({ type: 'release', id: release }, join(folder, 'Artwork Darkest Memories v2.png'));
            await app.data('choose-cover', { releaseId: release, linkId: png.id });
            await app.data('relink-file', { linkId: png.id, path: join(folder, 'photo.png') });
            expect((await studio.release(release)).coverLinkId).toBe(png.id);
        });

        it('refuses a path that is not on disk or already linked to the same target', async () => {
            const song = await studio.createSong('Break Me');
            const mix = await linkOne({ type: 'song', id: song }, join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav'));
            const other = join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 2.wav');
            await linkOne({ type: 'song', id: song }, other);
            expect(await app.invoke('relink-file', { linkId: mix.id, path: join(library.music, 'Nope.wav') })).toEqual({
                ok: false,
                error: { type: 'file.not_found_on_disk', params: { name: 'Nope.wav' }, violations: [] },
            });
            expect(await app.invoke('relink-file', { linkId: mix.id, path: other })).toEqual({
                ok: false,
                error: { type: 'file.already_linked', params: { name: 'Break Me - Mix 2.wav' }, violations: [] },
            });
            expect(await app.invoke('relink-file', { linkId: UNKNOWN_ID, path: other })).toMatchObject({
                error: { type: 'shared.not_found.file' },
            });
        });
    });

    describe('edit-file-link', () => {
        it('changes the label, kind and version', async () => {
            const song = await studio.createSong('Break Me');
            const wav = await linkOne({ type: 'song', id: song }, join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav'));
            expect(await app.data('edit-file-link', { linkId: wav.id, label: '  Final   mix ', kind: 'master', version: 7 })).toMatchObject(
                {
                    label: 'Final mix',
                    kind: 'master',
                    version: 7,
                },
            );
            expect(await app.data('edit-file-link', { linkId: wav.id, label: '', kind: 'demo', version: null })).toMatchObject({
                label: null,
                kind: 'demo',
                version: null,
            });
        });

        it('refuses a kind the target does not take and versions outside 1 to 999', async () => {
            const release = await studio.createRelease('Darkest Memories', 'single');
            const png = await linkOne({ type: 'release', id: release }, join(library.nextcloud, 'Darkest Memories Release', 'photo.png'));
            expect(await app.invoke('edit-file-link', { linkId: png.id, label: null, kind: 'master', version: null })).toMatchObject({
                error: { type: 'file.kind_not_allowed', params: { kind: 'master', target: 'release' } },
            });
            expect(await app.invoke('edit-file-link', { linkId: png.id, label: null, kind: 'visual', version: 1000 })).toMatchObject({
                error: { type: 'validation', violations: [{ path: 'version', key: 'invalid_number' }] },
            });
        });

        it('clears the final master or the cover when the link no longer qualifies', async () => {
            const song = await studio.createSong('Break Me');
            const master = await linkOne(
                { type: 'song', id: song },
                join(library.nextcloud, 'wetransfer_break-me_master02', 'Break me_Master02.wav'),
            );
            await app.data('choose-final-master', { songId: song, linkId: master.id });
            await app.data('edit-file-link', { linkId: master.id, label: null, kind: 'mix', version: 2 });
            expect((await studio.song(song)).finalMasterId).toBeNull();

            const release = await studio.createRelease('Darkest Memories', 'single');
            const art = await linkOne(
                { type: 'release', id: release },
                join(library.nextcloud, 'Darkest Memories Release', 'Artwork Darkest Memories v2.png'),
            );
            await app.data('choose-cover', { releaseId: release, linkId: art.id });
            await app.data('edit-file-link', { linkId: art.id, label: null, kind: 'visual', version: null });
            expect((await studio.release(release)).coverLinkId).toBe(art.id);
            await app.data('edit-file-link', { linkId: art.id, label: null, kind: 'notes', version: null });
            expect((await studio.release(release)).coverLinkId).toBeNull();
        });
    });

    describe('unlink-file', () => {
        it('removes the link only, and clears the final master and cover that used it (F11)', async () => {
            const song = await studio.createSong('Break Me');
            const path = join(library.nextcloud, 'wetransfer_break-me_master02', 'Break me_Master02.wav');
            const master = await linkOne({ type: 'song', id: song }, path);
            await app.data('choose-final-master', { songId: song, linkId: master.id });
            const release = await studio.createRelease('Darkest Memories', 'single');
            const art = await linkOne(
                { type: 'release', id: release },
                join(library.nextcloud, 'Darkest Memories Release', 'Artwork Darkest Memories v2.png'),
            );
            await app.data('choose-cover', { releaseId: release, linkId: art.id });
            const before = library.fingerprints();

            expect(await app.invoke('unlink-file', { linkId: master.id })).toEqual({ ok: true, data: null });
            expect(await app.invoke('unlink-file', { linkId: art.id })).toEqual({ ok: true, data: null });

            expect((await studio.song(song)).finalMasterId).toBeNull();
            expect((await studio.song(song)).masters).toEqual([]);
            expect((await studio.release(release)).coverLinkId).toBeNull();
            expect(library.fingerprints()).toEqual(before);
            expect(await app.invoke('unlink-file', { linkId: master.id })).toMatchObject({ error: { type: 'shared.not_found.file' } });
        });
    });

    describe('attach-file-link', () => {
        const attach = (linkId: string, target: { type: string; id: string }) => app.invoke('attach-file-link', { linkId, target });

        it('moves a link between its song and its stages, keeping its id, date, label and version (F3)', async () => {
            const song = await studio.createSong('She Needs Help');
            const rough = AudioFixtures.silentWav(join(library.music, 'She needs help', 'SNH rough mix.wav'));
            const mix = await linkOne({ type: 'song', id: song }, rough, 'mix');
            await app.data('edit-file-link', { linkId: mix.id, label: 'Rough mix', kind: 'mix', version: 1 });
            const before = library.fingerprints();
            app.clock.advance(86_400_000);
            const mixing = await studio.stage(song, 'mixing');

            const moved = await attach(mix.id, { type: 'stage', id: mixing.id });
            expect(moved).toMatchObject({
                ok: true,
                data: {
                    id: mix.id,
                    addedAt: mix.addedAt,
                    label: 'Rough mix',
                    kind: 'mix',
                    version: 1,
                    target: { type: 'stage', id: mixing.id },
                },
            });
            expect((await studio.stage(song, 'mixing')).files.map((file) => file.id)).toEqual([mix.id]);
            expect(rows.count('file_links')).toBe(1);

            expect(await attach(mix.id, { type: 'song', id: song })).toMatchObject({
                ok: true,
                data: { id: mix.id, target: { type: 'song', id: song } },
            });
            expect((await studio.stage(song, 'mixing')).files).toEqual([]);
            expect(await attach(mix.id, { type: 'song', id: song })).toMatchObject({ ok: true, data: { id: mix.id } });
            expect(library.fingerprints()).toEqual(before);
        });

        it('refuses a kind the stage does not take, a file already on the target, and a target outside the song', async () => {
            const song = await studio.createSong('Break Me');
            const other = await studio.createSong('Dark Anger');
            const mixing = await studio.stage(song, 'mixing');
            const mastering = await studio.stage(song, 'mastering');
            const masterPath = join(library.nextcloud, 'wetransfer_break-me_master02', 'Break me_Master02.wav');
            const master = await linkOne({ type: 'song', id: song }, masterPath, 'master');
            expect(await attach(master.id, { type: 'stage', id: mastering.id })).toMatchObject({
                error: { type: 'file.kind_not_allowed', params: { kind: 'master', target: 'stage' } },
            });

            const mixPath = join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav');
            const onSong = await linkOne({ type: 'song', id: song }, mixPath);
            await linkOne({ type: 'stage', id: mixing.id }, mixPath);
            expect(await attach(onSong.id, { type: 'stage', id: mixing.id })).toEqual({
                ok: false,
                error: { type: 'file.already_linked', params: { name: 'Break Me - Mix 3.wav' }, violations: [] },
            });

            const outside = { ok: false, error: { type: 'file.not_on_its_song', params: {}, violations: [] } };
            expect(await attach(onSong.id, { type: 'song', id: other })).toEqual(outside);
            expect(await attach(onSong.id, { type: 'stage', id: (await studio.stage(other, 'mixing')).id })).toEqual(outside);
            const release = await studio.createRelease('Darkest Memories', 'single');
            const art = await linkOne({ type: 'release', id: release }, join(library.nextcloud, 'Darkest Memories Release', 'photo.png'));
            expect(await attach(art.id, { type: 'song', id: song })).toEqual(outside);
            expect(await attach(UNKNOWN_ID, { type: 'song', id: song })).toMatchObject({ error: { type: 'shared.not_found.file' } });
            expect(await attach(onSong.id, { type: 'release', id: release })).toMatchObject({
                error: { type: 'validation', violations: [{ path: 'target.type', key: 'invalid_choice' }] },
            });
            expect((await studio.song(song)).files.map((file) => file.id)).toContain(onSong.id);
        });
    });

    describe('open-linked-file, reveal-linked-file and quick-look-linked-file', () => {
        it('opens allowlisted types with the default app or Logic, and only shows the others in Finder (F10)', async () => {
            const song = await studio.createSong('Break Me');
            const release = await studio.createRelease('Darkest Memories', 'single');
            const wav = await linkOne({ type: 'song', id: song }, join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav'));
            const aiff = await linkOne({ type: 'song', id: song }, join(library.music, 'Break Me', 'Audio Files', 'Guitar take#01.aif'));
            const project = await linkOne({ type: 'song', id: song }, join(library.music, 'Break Me', 'Break Me.logicx'));
            const tool = await linkOne({ type: 'release', id: release }, join(library.nextcloud, 'Tool.app'));
            const command = await linkOne({ type: 'release', id: release }, join(library.nextcloud, 'run.command'));
            expect([tool.kind, tool.fileType, tool.openable, command.openable, aiff.playable, aiff.openable]).toEqual([
                'other',
                'other',
                false,
                false,
                false,
                true,
            ]);

            for (const file of [wav, aiff, project]) {
                expect(await app.invoke('open-linked-file', { linkId: file.id })).toEqual({ ok: true, data: null });
            }
            expect(app.native.shell.opened).toEqual([wav.absolutePath, aiff.absolutePath, project.absolutePath]);
            for (const file of [tool, command]) {
                expect(await app.invoke('open-linked-file', { linkId: file.id })).toEqual({
                    ok: false,
                    error: { type: 'file.not_openable', params: { name: file.name }, violations: [] },
                });
                expect(await app.invoke('reveal-linked-file', { linkId: file.id })).toEqual({ ok: true, data: null });
            }
            expect(app.native.shell.opened).toHaveLength(3);
            expect(app.native.shell.revealed).toEqual([tool.absolutePath, command.absolutePath]);
            expect(await app.invoke('quick-look-linked-file', { linkId: tool.id })).toEqual({ ok: true, data: null });
            expect(app.native.shell.looked).toEqual([tool.absolutePath]);
        });

        it('opens Markdown inside a vault in Obsidian only when Obsidian is installed', async () => {
            const release = await studio.createRelease('Darkest Memories', 'single');
            const notes = await linkOne({ type: 'release', id: release }, join(library.nextcloud, 'notes.md'));
            expect(notes.opensWith).toBe('default');
            await app.data('open-linked-file', { linkId: notes.id });
            expect(app.native.shell.opened).toEqual([notes.absolutePath]);

            app.schemes.add('obsidian');
            app.kernel.probe.clear();
            expect((await studio.release(release)).files[0]?.opensWith).toBe('obsidian');
            await app.data('open-linked-file', { linkId: notes.id });
            expect(app.native.shell.urls).toEqual([`obsidian://open?path=${encodeURIComponent(notes.absolutePath)}`]);

            const outside = AudioFixtures.text(join(library.music, 'notes.md'), '# Not in a vault');
            expect((await linkOne({ type: 'release', id: release }, outside)).opensWith).toBe('default');
        });

        it('re-reads the file at open time: a folder swapped for an executable or an app is not opened (F10)', async () => {
            const release = await studio.createRelease('Darkest Memories', 'single');
            const notesFolder = join(library.nextcloud, 'Notes');
            const stemsFolder = join(library.nextcloud, 'Stems');
            mkdirSync(notesFolder);
            mkdirSync(stemsFolder);
            const notes = await linkOne({ type: 'release', id: release }, notesFolder);
            const stems = await linkOne({ type: 'release', id: release }, stemsFolder);
            expect([notes.fileType, notes.openable, stems.fileType, stems.openable]).toEqual(['folder', true, 'folder', true]);

            rmSync(notesFolder, { recursive: true });
            writeFileSync(notesFolder, '#!/bin/sh\necho hello\n', { mode: 0o755 });
            rmSync(stemsFolder, { recursive: true });
            const fakeApp = join(library.nextcloud, 'Fake.app');
            mkdirSync(join(fakeApp, 'Contents'), { recursive: true });
            symlinkSync(fakeApp, stemsFolder);

            for (const file of [notes, stems]) {
                expect(await app.invoke('open-linked-file', { linkId: file.id })).toEqual({
                    ok: false,
                    error: { type: 'file.not_openable', params: { name: file.name }, violations: [] },
                });
            }
            app.kernel.probe.clear();
            const shown = (await studio.release(release)).files;
            expect(shown.find((file) => file.id === notes.id)).toMatchObject({ fileType: 'other', openable: false });
            for (const file of [notes, stems]) {
                expect(await app.invoke('open-linked-file', { linkId: file.id })).toMatchObject({ error: { type: 'file.not_openable' } });
                expect(await app.invoke('reveal-linked-file', { linkId: file.id })).toEqual({ ok: true, data: null });
            }
            expect(app.native.shell.opened).toEqual([]);
            expect(app.native.shell.revealed).toEqual([notes.absolutePath, stems.absolutePath]);
        });

        it('opens the canonical path, not the stored one', async () => {
            const song = await studio.createSong('Break Me');
            const real = join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav');
            const wav = await linkOne({ type: 'song', id: song }, real);
            const moved = join(library.home, 'Moved');
            renameSync(library.music, moved);
            symlinkSync(moved, library.music);
            app.kernel.probe.clear();
            expect(await app.invoke('open-linked-file', { linkId: wav.id })).toEqual({ ok: true, data: null });
            expect(app.native.shell.opened).toEqual([join(moved, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav')]);
        });

        it('reports a missing file and a file macOS could not open', async () => {
            const song = await studio.createSong('Break Me');
            const gone = AudioFixtures.silentWav(join(library.music, 'Gone.wav'));
            const lost = await linkOne({ type: 'song', id: song }, gone);
            const wav = await linkOne({ type: 'song', id: song }, join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 3.wav'));
            rmSync(gone);
            app.kernel.probe.clear();
            const missing = { ok: false, error: { type: 'file.not_found_on_disk', params: { name: 'Gone.wav' }, violations: [] } };
            expect(await app.invoke('open-linked-file', { linkId: lost.id })).toEqual(missing);
            expect(await app.invoke('reveal-linked-file', { linkId: lost.id })).toEqual(missing);
            expect(await app.invoke('quick-look-linked-file', { linkId: lost.id })).toEqual(missing);
            expect(app.native.shell.looked).toEqual([]);
            app.native.shell.openError = 'No application knows how to open this file.';
            expect(await app.invoke('open-linked-file', { linkId: wav.id })).toEqual({
                ok: false,
                error: { type: 'file.cannot_open', params: { name: 'Break Me - Mix 3.wav' }, violations: [] },
            });
            expect(await app.invoke('open-linked-file', { linkId: wav.id, path: '/etc/passwd' })).toMatchObject({
                error: { type: 'validation', violations: [{ path: 'path', key: 'unexpected_field' }] },
            });
        });
    });

    describe('choose-paths, show-library-root and open-data-folder', () => {
        it('returns the paths chosen in a read-only dialog', async () => {
            app.native.dialogs.answerOpen([join(library.music, 'Break Me')]);
            expect(await app.data('choose-paths', { purpose: 'import-folder' })).toEqual({
                canceled: false,
                paths: [join(library.music, 'Break Me')],
            });
            expect(await app.data('choose-paths', { purpose: 'link-files' })).toEqual({ canceled: true, paths: [] });
            expect(app.native.dialogs.opened).toEqual(['import-folder', 'link-files']);
            for (const purpose of ['backup-folder', 'restore-from-export', 'export-data']) {
                expect(await app.invoke('choose-paths', { purpose })).toMatchObject({
                    error: { type: 'validation', violations: [{ path: 'purpose', key: 'invalid_choice' }] },
                });
            }
        });

        it('shows a library folder in Finder by its id, and says when it is not found', async () => {
            const view = await addRoot(library.music, 'Music');
            const id = view.roots[0]?.id ?? '';
            expect(await app.invoke('show-library-root', { id })).toEqual({ ok: true, data: null });
            expect(app.native.shell.revealed).toEqual([library.music]);

            renameSync(library.music, `${library.music} moved`);
            app.kernel.probe.clear();
            expect(await app.invoke('show-library-root', { id })).toMatchObject({ ok: false, error: { type: 'file.not_found_on_disk' } });
            renameSync(`${library.music} moved`, library.music);

            expect(await app.invoke('show-library-root', { id: UNKNOWN_ID })).toMatchObject({ ok: false });
            expect(await app.invoke('show-library-root', { path: library.music })).toMatchObject({ error: { type: 'validation' } });
            expect(app.native.shell.revealed).toEqual([library.music]);
        });

        it('opens the app data folder', async () => {
            expect(await app.invoke('open-data-folder', {})).toEqual({ ok: true, data: null });
            expect(app.native.shell.opened).toEqual([app.kernel.config.userDataDir]);
        });
    });

    describe('views of files', () => {
        it('reports the size and the newest Logic project save', async () => {
            const song = await studio.createSong('Break Me');
            const project = await linkOne({ type: 'song', id: song }, join(library.music, 'Break Me', 'Break Me.logicx'));
            expect(project.modifiedAt).toBe('2026-03-11T00:00:00.000Z');
            writeFileSync(join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 2.wav'), 'shorter');
            app.kernel.probe.clear();
            const mix = await linkOne({ type: 'song', id: song }, join(library.music, 'Break Me', 'Bounces', 'Break Me - Mix 2.wav'));
            expect(mix.sizeBytes).toBe(7);
        });
    });
});
