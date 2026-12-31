import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TaskFeed } from '../../../../src/contract/taskFeed';
import type { ClipView, FootageView, PostView } from '../../../../src/contract/views';
import { PERFORMANCE_SERIES_ID } from '../../../../src/main/Publishing/Infrastructure/Persistence/Sqlite/SeriesSeed';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';
import { writeMp4 } from '../../../support/VideoFixtures';

const failure = (type: string, params: Record<string, unknown> = {}) => ({ ok: false, error: { type, params, violations: [] } });

const VIDEOS = ['snh_gtr_take1.mov', 'snh_gtr_take2.mov', 'snh perf chorus.mov', 'broll_rain.mov', 'IMG_4411.MOV', 'B roll/rain 2.mp4'];

describe('Footage use cases (J1–J12)', () => {
    let app: TestKernel;
    let studio: Studio;
    let ep: string;
    let snh: string;
    let nge: string;
    let shoot: string;
    let folder: string;

    const clip = (view: FootageView, name: string): ClipView => {
        const found = view.clips.find((candidate) => candidate.link.name === name);
        if (found === undefined) {
            throw new Error(`No clip ${name}`);
        }
        return found;
    };

    const rk = async (day: string): Promise<string> => {
        const view = await app.data('show-publishing', {});
        const found = view.posts.find((candidate) => candidate.origin === 'rhythm' && candidate.day === day);
        if (found === undefined) {
            throw new Error(`No rhythm post on ${day}`);
        }
        return found.key;
    };

    const post = async (key: string): Promise<PostView> => {
        const view = await app.data('show-publishing', {});
        const found = [...view.missed, ...view.posts].find((candidate) => candidate.key === key);
        if (found === undefined) {
            throw new Error(`No post ${key}`);
        }
        return found;
    };

    const facts = (names: readonly string[] = VIDEOS): Record<string, [number, number]> =>
        Object.fromEntries(
            names.map((name) => {
                const stat = statSync(join(folder, name));
                return [name, [stat.size, stat.mtimeMs]];
            }),
        );

    const importAll = async (): Promise<string[]> => {
        const preview = await app.data('preview-clip-import', { target: { type: 'step', id: shoot }, folder });
        const report = await app.data('import-clips', {
            target: { type: 'step', id: shoot },
            folder,
            linkFolder: true,
            files: preview.rows.map((row) => ({ path: row.path, songId: row.guess.songId, kind: row.guess.kind })),
        });
        return report.linkIds;
    };

    beforeEach(async () => {
        app = TestKernel.boot({ now: '2027-08-13T20:00:00+02:00' });
        studio = new Studio(app);
        ep = await studio.createRelease('Untitled EP', 'ep', '2027-09-17');
        [snh = '', nge = ''] = await studio.addSongs(ep, ['She Needs Help', 'Never Good Enough']);
        await studio.legacyVideoSteps(ep);
        await studio.setStep(ep, 'video_shoot', 'done');
        shoot = (await studio.planStep(ep, 'video_shoot')).id;
        app.clock.set('2027-08-20T09:00:00+02:00');
        folder = app.dir.join('Shoot 1');
        for (const name of [...VIDEOS, '.hidden/secret.mov', 'Session.logicx/inside.mov']) {
            writeMp4(join(folder, name));
        }
        writeFileSync(join(folder, 'notes.txt'), 'shot list');
    });

    afterEach(() => {
        app.close();
    });

    describe('import from a folder (J4, J5)', () => {
        it('previews the videos with their guesses and probes, skipping hidden folders, packages, other files and aliases', async () => {
            writeMp4(app.dir.join('Elsewhere', 'real.mov'));
            symlinkSync(app.dir.join('Elsewhere', 'real.mov'), join(folder, 'link.mov'));
            symlinkSync(join(folder, 'snh_gtr_take1.mov'), join(folder, 'alias.mov'));
            await app.data('link-files', { target: { type: 'song', id: snh }, paths: [join(folder, 'snh_gtr_take2.mov')], kind: null });
            const preview = await app.data('preview-clip-import', { target: { type: 'step', id: shoot }, folder });
            expect([preview.folder, preview.target, preview.truncated, preview.folderLinked]).toEqual([
                folder,
                { type: 'step', id: shoot, label: 'Untitled EP' },
                false,
                false,
            ]);
            expect(preview.songs.map((song) => song.title)).toEqual(['She Needs Help', 'Never Good Enough']);
            const paths = preview.rows.map((row) => row.path);
            expect([...paths].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }))).toEqual(paths);
            expect(
                Object.fromEntries(preview.rows.map((row) => [row.path, [row.state, row.guess.songId, row.guess.kind, row.folder]])),
            ).toEqual({
                'B roll/rain 2.mp4': ['new', null, 'mood_broll', 'B roll'],
                'broll_rain.mov': ['new', null, 'mood_broll', ''],
                'IMG_4411.MOV': ['new', null, null, ''],
                'snh perf chorus.mov': ['new', snh, 'performance', ''],
                'snh_gtr_take1.mov': ['new', snh, 'guitar_playthrough', ''],
                'snh_gtr_take2.mov': ['in_library', null, null, ''],
            });
            const take1 = preview.rows.find((row) => row.path === 'snh_gtr_take1.mov');
            expect(take1?.probe).toEqual({ seconds: 12.75, orientation: 'horizontal' });
            expect(preview.rows.find((row) => row.state === 'in_library')).toMatchObject({
                probe: null,
                inLibraryAs: { target: 'She Needs Help' },
            });
            const report = await app.data('import-clips', {
                target: { type: 'step', id: shoot },
                folder,
                linkFolder: false,
                files: [
                    { path: 'alias.mov', songId: null, kind: null },
                    { path: 'link.mov', songId: null, kind: null },
                    { path: 'snh_gtr_take1.mov', songId: snh, kind: 'guitar_playthrough' },
                ],
            });
            expect([report.imported, report.skipped]).toEqual([
                1,
                [
                    { path: 'alias.mov', reason: 'gone' },
                    { path: 'link.mov', reason: 'gone' },
                ],
            ]);
            const footage = await app.data('show-footage', {});
            expect(clip(footage, 'snh_gtr_take1.mov').kind).toBe('guitar_playthrough');
            expect(footage.clips.map((entry) => entry.link.name)).toEqual(['snh_gtr_take1.mov', 'snh_gtr_take2.mov']);
        });

        it('imports what is still there with the tags kept, links the folder once, reads nothing back into the folder, and undoes', async () => {
            const before = facts();
            await app.data('link-files', { target: { type: 'song', id: snh }, paths: [join(folder, 'snh_gtr_take2.mov')], kind: null });
            rmSync(join(folder, 'B roll', 'rain 2.mp4'));
            const report = await app.data('import-clips', {
                target: { type: 'step', id: shoot },
                folder,
                linkFolder: true,
                files: [
                    { path: 'snh_gtr_take1.mov', songId: snh, kind: 'guitar_playthrough' },
                    { path: 'snh_gtr_take2.mov', songId: snh, kind: 'guitar_playthrough' },
                    { path: 'snh perf chorus.mov', songId: snh, kind: 'performance' },
                    { path: 'broll_rain.mov', songId: null, kind: 'mood_broll' },
                    { path: 'IMG_4411.MOV', songId: null, kind: null },
                    { path: 'B roll/rain 2.mp4', songId: null, kind: 'mood_broll' },
                    { path: 'notes.txt', songId: null, kind: null },
                ],
            });
            expect([report.imported, report.inLibrary, report.skipped, report.linkIds.length]).toEqual([
                4,
                1,
                [
                    { path: 'B roll/rain 2.mp4', reason: 'gone' },
                    { path: 'notes.txt', reason: 'not_video' },
                ],
                5,
            ]);
            const { 'B roll/rain 2.mp4': gone, ...kept } = before;
            expect(gone).toBeDefined();
            expect(facts(Object.keys(kept))).toEqual(kept);
            const footage = await app.data('show-footage', {});
            expect(footage.clips.map((entry) => [entry.link.name, entry.song?.title ?? null, entry.kind, entry.state])).toEqual([
                ['snh_gtr_take1.mov', 'She Needs Help', 'guitar_playthrough', 'ready'],
                ['snh perf chorus.mov', 'She Needs Help', 'performance', 'ready'],
                ['broll_rain.mov', null, 'mood_broll', 'ready'],
                ['IMG_4411.MOV', null, null, 'unsorted'],
                ['snh_gtr_take2.mov', null, null, 'unsorted'],
            ]);
            expect(clip(footage, 'snh_gtr_take1.mov')).toMatchObject({
                source: 'video_shoot',
                readyOn: '2027-08-13',
                origin: { release: { id: ep }, step: { id: shoot, templateKey: 'video_shoot' } },
                probe: { seconds: 12.75, orientation: 'horizontal' },
                pickedFor: null,
                usedOn: null,
            });
            expect(clip(footage, 'snh_gtr_take2.mov')).toMatchObject({
                source: 'studio',
                origin: { song: { id: snh } },
                readyOn: '2027-08-20',
            });
            expect(footage.stock).toEqual([
                {
                    song: { id: snh, title: 'She Needs Help' },
                    kinds: [
                        { kind: 'guitar_playthrough', ready: 1, picked: 0, used: 0 },
                        { kind: 'performance', ready: 1, picked: 0, used: 0 },
                    ],
                },
            ]);
            expect(footage.shoots.find((row) => row.step.id === shoot)).toMatchObject({
                step: { status: 'done', doneOn: '2027-08-13' },
                folder: { name: 'Shoot 1', missing: false },
                clips: 4,
                ready: 3,
            });
            const again = await app.data('import-clips', {
                target: { type: 'step', id: shoot },
                folder,
                linkFolder: true,
                files: [{ path: 'snh_gtr_take1.mov', songId: snh, kind: 'guitar_playthrough' }],
            });
            expect(again).toEqual({ imported: 0, inLibrary: 1, skipped: [], linkIds: [] });
            expect(await app.data('undo-clip-import', { linkIds: report.linkIds })).toBeNull();
            const undone = await app.data('show-footage', {});
            expect(undone.clips.map((entry) => entry.link.name)).toEqual(['snh_gtr_take2.mov']);
            expect(app.kernel.database.all('SELECT link_id FROM clips')).toEqual([]);
            expect(readdirSync(folder).sort()).toEqual(
                [
                    '.hidden',
                    'B roll',
                    'IMG_4411.MOV',
                    'Session.logicx',
                    'broll_rain.mov',
                    'notes.txt',
                    'snh perf chorus.mov',
                    'snh_gtr_take1.mov',
                    'snh_gtr_take2.mov',
                ].sort(),
            );
        });

        it('imports rushes onto a shoot: its songs come first, they are ready from its day, and the shoot stays while it holds them', async () => {
            const preview = await app.data('preview-shoot', { day: '2027-08-20', seriesId: PERFORMANCE_SERIES_ID });
            const keys = preview.videos.slice(0, 3).map((video) => video.key);
            await app.data('mark-shoot', { day: '2027-08-15', keys });
            const [shot] = (await app.data('show-footage', {})).batchShoots;
            const songs = [...new Set(preview.videos.slice(0, 3).flatMap((video) => (video.song === null ? [] : [video.song.title])))];
            expect(shot).toMatchObject({ day: '2027-08-15', videos: 3, posted: 0, cut: 0, toCut: 3, folder: null, clips: 0, withSong: 0 });
            expect(shot?.songs.map((entry) => entry.song.title)).toEqual(songs);
            const id = shot?.id ?? '';
            const rushes = await app.data('preview-clip-import', { target: { type: 'shoot', id }, folder });
            expect([rushes.target, rushes.folderLinked, rushes.songs.slice(0, songs.length).map((song) => song.title)]).toEqual([
                { type: 'shoot', id, label: '2027-08-15' },
                false,
                songs,
            ]);
            await app.data('import-clips', {
                target: { type: 'shoot', id },
                folder,
                linkFolder: true,
                files: rushes.rows.map((row) => ({ path: row.path, songId: null, kind: null })),
            });
            const footage = await app.data('show-footage', {});
            expect(clip(footage, 'IMG_4411.MOV')).toMatchObject({
                source: 'video_shoot',
                readyOn: '2027-08-15',
                state: 'unsorted',
                origin: { shoot: { id, day: '2027-08-15' } },
            });
            expect(footage.batchShoots[0]).toMatchObject({
                clips: VIDEOS.length,
                withSong: 0,
                folder: { name: 'Shoot 1', missing: false },
            });
            const again = await app.data('preview-clip-import', { target: { type: 'step', id: shoot }, folder });
            expect(again.rows.find((row) => row.path === 'IMG_4411.MOV')?.inLibraryAs).toEqual({
                target: '2027-08-15',
                shoot: '2027-08-15',
            });
            await app.data('set-video-progress', { keys, progress: 'unshot' });
            expect((await app.data('show-footage', {})).batchShoots).toMatchObject([{ id, videos: 0, clips: VIDEOS.length }]);
        });

        it('imports rushes of unplanned videos onto the shoot of their day, made by the import, reused after, and gone with its Undo', async () => {
            const target = { type: 'day', id: '2027-08-10', seriesId: null } as const;
            const rushes = await app.data('preview-clip-import', { target, folder });
            expect([rushes.target, rushes.folderLinked, rushes.songs.length]).toEqual([
                { type: 'day', id: '2027-08-10', label: '2027-08-10' },
                false,
                2,
            ]);
            expect((await app.data('show-footage', {})).batchShoots).toEqual([]);
            const report = await app.data('import-clips', {
                target,
                folder,
                linkFolder: true,
                files: [{ path: 'IMG_4411.MOV', songId: nge, kind: null }],
            });
            const [shot] = (await app.data('show-footage', {})).batchShoots;
            expect(shot).toMatchObject({ day: '2027-08-10', videos: 0, clips: 1, withSong: 1, folder: { name: 'Shoot 1' } });
            expect(clip(await app.data('show-footage', {}), 'IMG_4411.MOV')).toMatchObject({
                source: 'video_shoot',
                readyOn: '2027-08-10',
            });
            await app.data('import-clips', {
                target,
                folder,
                linkFolder: true,
                files: [{ path: 'broll_rain.mov', songId: null, kind: null }],
            });
            expect((await app.data('show-footage', {})).batchShoots).toMatchObject([{ id: shot?.id, clips: 2 }]);
            const again = await app.data('import-clips', {
                target: { type: 'day', id: '2027-08-11', seriesId: null },
                folder,
                linkFolder: false,
                files: [{ path: 'IMG_4411.MOV', songId: null, kind: null }],
            });
            expect([again.imported, again.inLibrary, (await app.data('show-footage', {})).batchShoots.length]).toEqual([0, 1, 1]);
            await app.data('undo-clip-import', { linkIds: report.linkIds });
            expect((await app.data('show-footage', {})).batchShoots).toMatchObject([{ id: shot?.id, clips: 1 }]);
            const footage = await app.data('show-footage', {});
            await app.data('undo-clip-import', { linkIds: footage.clips.map((entry) => entry.link.id) });
            expect((await app.data('show-footage', {})).batchShoots).toEqual([]);
            expect(
                await app.invoke('preview-clip-import', { target: { type: 'day', id: '2027-08-21', seriesId: null }, folder }),
            ).toMatchObject(failure('shoot.day_out_of_range'));
            expect(await app.invoke('preview-clip-import', { target: { type: 'day', id: snh, seriesId: null }, folder })).toMatchObject({
                ok: false,
                error: { type: 'validation' },
            });
        });

        it('makes one New shoot… per day and series', async () => {
            const onDay = (seriesId: string | null, path: string) =>
                app.data('import-clips', {
                    target: { type: 'day', id: '2027-08-10', seriesId },
                    folder,
                    linkFolder: false,
                    files: [{ path, songId: null, kind: null }],
                });
            await onDay(PERFORMANCE_SERIES_ID, 'IMG_4411.MOV');
            await onDay(null, 'broll_rain.mov');
            await onDay(PERFORMANCE_SERIES_ID, 'snh_gtr_take1.mov');
            const { batchShoots, clips } = await app.data('show-footage', {});
            expect(batchShoots.map((shoot) => [shoot.series?.name ?? null, shoot.clips])).toEqual(
                expect.arrayContaining([
                    ['Performance', 2],
                    [null, 1],
                ]),
            );
            expect(batchShoots).toHaveLength(2);
            expect(clips.filter((entry) => entry.seriesId === PERFORMANCE_SERIES_ID)).toHaveLength(2);
            expect(
                await app.invoke('preview-clip-import', { target: { type: 'day', id: '2027-08-10', seriesId: snh }, folder }),
            ).toMatchObject({ ok: false, error: { type: 'shared.not_found.series' } });
        });

        it('imports onto a song, refuses an unknown target and a missing folder', async () => {
            const preview = await app.data('preview-clip-import', { target: { type: 'song', id: nge }, folder });
            expect([preview.target.label, preview.folderLinked, preview.songs[0]?.title]).toEqual([
                'Never Good Enough',
                true,
                'Never Good Enough',
            ]);
            expect(preview.rows.find((row) => row.path === 'IMG_4411.MOV')?.guess.songId).toBe(nge);
            expect(await app.invoke('preview-clip-import', { target: { type: 'step', id: snh }, folder })).toMatchObject(
                failure('shared.not_found.step', { id: snh }),
            );
            expect(
                await app.invoke('preview-clip-import', { target: { type: 'song', id: nge }, folder: join(folder, 'nowhere') }),
            ).toMatchObject(failure('file.not_found_on_disk', { name: 'nowhere' }));
            expect(
                await app.invoke('import-clips', {
                    target: { type: 'song', id: nge },
                    folder,
                    linkFolder: false,
                    files: [{ path: '../x.mov', songId: null, kind: null }],
                }),
            ).toMatchObject({
                ok: false,
                error: { type: 'validation' },
            });
        });
    });

    describe('tags, picks and used marks (J3, J6–J8, J12)', () => {
        let take1: string;
        let take2: string;
        let perf: string;
        let unsorted: string;
        let folderLink: string;

        beforeEach(async () => {
            const ids = await importAll();
            const footage = await app.data('show-footage', {});
            take1 = clip(footage, 'snh_gtr_take1.mov').link.id;
            take2 = clip(footage, 'snh_gtr_take2.mov').link.id;
            perf = clip(footage, 'snh perf chorus.mov').link.id;
            unsorted = clip(footage, 'IMG_4411.MOV').link.id;
            folderLink = ids.find((id) => !footage.clips.some((entry) => entry.link.id === id)) ?? '';
        });

        it('J3 tags a clip, and refuses a link that is not a video, an unknown link and an unknown song', async () => {
            const view = await app.data('tag-clips', { clips: [{ linkId: unsorted, songId: nge, kind: 'performance' }] });
            expect(clip(view, 'IMG_4411.MOV')).toMatchObject({ song: { id: nge }, kind: 'performance', state: 'ready' });
            await app.data('tag-clips', { clips: [{ linkId: unsorted, songId: null, kind: null }] });
            expect(app.kernel.database.get('SELECT count(*) AS n FROM clips WHERE link_id = :id', { id: unsorted })).toEqual({ n: 0 });
            expect(await app.invoke('tag-clips', { clips: [{ linkId: folderLink, songId: null, kind: 'performance' }] })).toMatchObject(
                failure('clip.not_a_video', { name: 'Shoot 1' }),
            );
            expect(await app.invoke('tag-clips', { clips: [{ linkId: snh, songId: null, kind: null }] })).toMatchObject(
                failure('shared.not_found.clip', { id: snh }),
            );
            expect(await app.invoke('tag-clips', { clips: [{ linkId: take1, songId: ep, kind: null }] })).toMatchObject(
                failure('shared.not_found.song', { id: ep }),
            );
        });

        it('J3 tags several clips in one command, each with its own song and kind, and refuses them all when one is wrong', async () => {
            const view = await app.data('tag-clips', {
                clips: [
                    { linkId: unsorted, songId: nge, kind: null },
                    { linkId: perf, songId: nge, kind: 'performance' },
                ],
            });
            expect([clip(view, 'IMG_4411.MOV'), clip(view, 'snh perf chorus.mov')]).toMatchObject([
                { song: { id: nge }, kind: null },
                { song: { id: nge }, kind: 'performance' },
            ]);
            expect(
                await app.invoke('tag-clips', {
                    clips: [
                        { linkId: take1, songId: null, kind: null },
                        { linkId: folderLink, songId: null, kind: null },
                    ],
                }),
            ).toMatchObject(failure('clip.not_a_video', { name: 'Shoot 1' }));
            expect(clip(await app.data('show-footage', {}), 'snh_gtr_take1.mov').song).not.toBeNull();
            const used = await app.data('mark-clips-used', {
                clips: [
                    { linkId: unsorted, on: '2027-08-19' },
                    { linkId: perf, on: '2027-08-18' },
                ],
            });
            expect([clip(used, 'IMG_4411.MOV').usedOn, clip(used, 'snh perf chorus.mov').usedOn]).toEqual(['2027-08-19', '2027-08-18']);
        });

        it('J12 counts the stock on the posts it governs and the clips on their shoot', async () => {
            const first = await post(await rk('2027-08-24'));
            expect([first.song?.title, first.kind, first.stockLeft, first.clipNote, first.clips]).toEqual([
                'She Needs Help',
                'performance',
                2,
                'pick',
                [],
            ]);
            expect([(await post(await rk('2027-08-28'))).stockLeft, (await post(await rk('2027-09-01'))).clipNote]).toEqual([
                1,
                'none_left',
            ]);
            const release = await studio.release(ep);
            expect(release.plan.steps.find((step) => step.id === shoot)?.clips).toEqual({ count: 6, ready: 5 });
            expect(release.plan.steps.find((step) => step.templateKey === 'photo_shoot')?.clips).toBeNull();
            expect((await studio.song(snh)).footage).toEqual({ count: 3, ready: 3 });
            expect((await studio.song(nge)).footage).toBeNull();
        });

        it('J6 picks clips for generated, posting-step and added posts, moves them, and refuses unknown posts', async () => {
            let view = await app.data('pick-clip', { linkId: take1, postKey: await rk('2027-08-24') });
            expect(clip(view, 'snh_gtr_take1.mov')).toMatchObject({
                state: 'picked',
                pickedFor: { key: await rk('2027-08-24'), day: '2027-08-24', kind: 'performance', song: { id: snh }, status: 'todo' },
            });
            const picked = await post(await rk('2027-08-24'));
            expect([picked.clips, picked.stockLeft, picked.clipNote, picked.progress]).toEqual([
                [{ linkId: take1, name: 'snh_gtr_take1.mov', missing: false }],
                1,
                null,
                'shot',
            ]);
            expect((await app.data('show-publishing', {})).nextShoots.flatMap((shoot) => shoot.keys)).not.toContain(await rk('2027-08-24'));
            const stepPost = (await app.data('show-publishing', {})).posts.find(
                (candidate) => candidate.kind === 'performance' && candidate.origin === 'step',
            );
            view = await app.data('pick-clip', { linkId: perf, postKey: stepPost?.key ?? '' });
            expect(clip(view, 'snh perf chorus.mov').pickedFor?.key).toBe(stepPost?.key);
            const added = await app.data('add-post', {
                day: '2027-09-02',
                songId: snh,
                kind: 'guitar_playthrough',
                title: null,
                notes: null,
            });
            const addedKey = added.posts.find((candidate) => candidate.origin === 'added')?.key ?? '';
            view = await app.data('pick-clip', { linkId: take1, postKey: addedKey });
            expect(clip(view, 'snh_gtr_take1.mov').pickedFor?.key).toBe(addedKey);
            expect([(await post(await rk('2027-08-24'))).clips, (await post(await rk('2027-08-24'))).progress]).toEqual([[], 'unshot']);
            expect(await app.invoke('pick-clip', { linkId: take2, postKey: 'r:2027-09-02' })).toMatchObject(
                failure('shared.not_found.post', { id: 'r:2027-09-02' }),
            );
            view = await app.data('unpick-clip', { linkId: take1 });
            expect(clip(view, 'snh_gtr_take1.mov')).toMatchObject({ state: 'ready', pickedFor: null });
        });

        it('J12 a posting step carries its clip line on the release plan and on What’s next', async () => {
            const videoPosted = await studio.planStep(ep, 'video_posted');
            const nextVideo = async () => {
                const next = await app.data('show-next', {});
                const found = [...next.overdue, ...next.thisWeek, ...next.nextWeek, ...next.later].find(
                    (item) => item.kind === 'step' && item.id === videoPosted.id,
                );
                return found?.kind === 'step' ? found.video : undefined;
            };
            const planVideo = async () => (await studio.release(ep)).plan.steps.find((step) => step.id === videoPosted.id)?.video;
            expect(await planVideo()).toMatchObject({ kind: 'performance', clips: [], stockLeft: 0, clipNote: 'none_left' });
            expect(await nextVideo()).toMatchObject({ kind: 'performance', clips: [], stockLeft: 0, clipNote: 'none_left' });
            await app.data('pick-clip', { linkId: perf, postKey: `s:${videoPosted.id}` });
            const picked = { clips: [{ linkId: perf, name: 'snh perf chorus.mov', missing: false }], stockLeft: 0, clipNote: null };
            expect(await planVideo()).toMatchObject(picked);
            expect(await nextVideo()).toMatchObject(picked);
            await app.data('unpick-clip', { linkId: perf });
            await app.data('mark-clips-used', { clips: [{ linkId: perf, on: '2027-08-19' }] });
            expect(await nextVideo()).toMatchObject({ clips: [], stockLeft: 0, clipNote: 'none_left' });
        });

        it('J7 a clip is used while its post is done, and never picked again until marked unused', async () => {
            await app.data('pick-clip', { linkId: take1, postKey: await rk('2027-08-24') });
            await app.data('set-post-status', { key: await rk('2027-08-24'), status: 'done' });
            let view = await app.data('show-footage', {});
            expect(clip(view, 'snh_gtr_take1.mov')).toMatchObject({ state: 'used', usedOn: '2027-08-24', usedByHand: false });
            expect(await app.invoke('pick-clip', { linkId: take1, postKey: await rk('2027-09-01') })).toMatchObject(
                failure('clip.used', { day: '2027-08-24' }),
            );
            await app.data('set-post-status', { key: await rk('2027-08-24'), status: 'skipped' });
            view = await app.data('show-footage', {});
            expect(clip(view, 'snh_gtr_take1.mov').state).toBe('picked');
            expect(await app.invoke('mark-clips-used', { clips: [{ linkId: take1, on: '2027-08-19' }] })).toMatchObject(
                failure('clip.picked', { day: '2027-08-24' }),
            );
            await app.data('set-post-status', { key: await rk('2027-08-24'), status: 'todo' });
            view = await app.data('mark-clips-used', { clips: [{ linkId: take2, on: '2027-08-19' }] });
            expect(clip(view, 'snh_gtr_take2.mov')).toMatchObject({ state: 'used', usedOn: '2027-08-19', usedByHand: true });
            expect(await app.invoke('pick-clip', { linkId: take2, postKey: await rk('2027-09-01') })).toMatchObject(
                failure('clip.used', { day: '2027-08-19' }),
            );
            expect(await app.invoke('mark-clips-used', { clips: [{ linkId: take2, on: '2027-08-21' }] })).toMatchObject(
                failure('clip.day_out_of_range'),
            );
            view = await app.data('mark-clips-used', { clips: [{ linkId: take2, on: null }] });
            expect(clip(view, 'snh_gtr_take2.mov').state).toBe('ready');
        });

        it('J6 sets a post’s whole list, refusing a clip picked by another post', async () => {
            await app.data('pick-clip', { linkId: perf, postKey: await rk('2027-08-24') });
            let view = await app.data('set-post-clips', { postKey: await rk('2027-09-01'), linkIds: [take1, take2] });
            expect(['snh_gtr_take1.mov', 'snh_gtr_take2.mov'].map((name) => clip(view, name).pickedFor?.key)).toEqual([
                await rk('2027-09-01'),
                await rk('2027-09-01'),
            ]);
            expect(await app.invoke('set-post-clips', { postKey: await rk('2027-09-01'), linkIds: [take1, perf] })).toMatchObject(
                failure('clip.picked_elsewhere', { name: 'snh perf chorus.mov', day: '2027-08-24' }),
            );
            view = await app.data('set-post-clips', { postKey: await rk('2027-09-01'), linkIds: [take2] });
            expect([clip(view, 'snh_gtr_take1.mov').state, clip(view, 'snh_gtr_take2.mov').pickedFor?.key]).toEqual([
                'ready',
                await rk('2027-09-01'),
            ]);
        });

        it('V8 deleting an added post releases its clips, and adding it back with clipIds picks them again', async () => {
            const added = await app.data('add-post', {
                day: '2027-09-02',
                songId: snh,
                kind: 'guitar_playthrough',
                title: null,
                notes: null,
                clipIds: [take1, take2],
            });
            const key = added.posts.find((candidate) => candidate.origin === 'added')?.key ?? '';
            expect((await post(key)).clips.map((ref) => ref.linkId)).toEqual([take1, take2].sort());
            await app.data('delete-post', { key });
            expect(app.kernel.database.all('SELECT link_id FROM clips WHERE post_key IS NOT NULL')).toEqual([]);
            await app.data('mark-clips-used', { clips: [{ linkId: take2, on: '2027-08-19' }] });
            expect(
                await app.invoke('add-post', {
                    day: '2027-09-02',
                    songId: snh,
                    kind: 'guitar_playthrough',
                    title: null,
                    notes: null,
                    clipIds: [take1, take2],
                }),
            ).toMatchObject(failure('clip.used', { day: '2027-08-19' }));
            expect((await app.data('show-publishing', {})).posts.filter((candidate) => candidate.origin === 'added')).toEqual([]);
        });

        it('J12 the Super Productivity task of a post or posting step ends with its clip line, and a tick there marks the clip used', async () => {
            await app.data('configure-task-sharing', { enabled: true });
            const feed = (): TaskFeed => {
                void app.kernel.handlers.publishTaskFeed.attempt();
                return JSON.parse(readFileSync(app.dir.join('userData', 'super-productivity', 'tasks.json'), 'utf8')) as TaskFeed;
            };
            const item = (id: string): { rev: string; block: string } | undefined => feed().open.find((candidate) => candidate.id === id);
            const lastLine = (id: string): string | undefined => item(id)?.block.split('\n').at(-1);
            expect(lastLine(`post:${await rk('2027-08-24')}`)).toBe('2 clips of She Needs Help ready.');
            expect(lastLine(`post:${await rk('2027-08-28')}`)).toBe('1 clip of She Needs Help ready.');
            const videoPosted = await studio.planStep(ep, 'video_posted');
            expect(lastLine(`step:${videoPosted.id}`)).toBe('No clip of She Needs Help left.');
            const rev = item(`post:${await rk('2027-09-01')}`)?.rev;
            await app.data('pick-clip', { linkId: take1, postKey: await rk('2027-09-01') });
            expect(lastLine(`post:${await rk('2027-09-01')}`)).toBe('Clip: snh_gtr_take1.mov.');
            expect(item(`post:${await rk('2027-09-01')}`)?.rev).not.toBe(rev);
            const instance = feed().instance;
            mkdirSync(app.dir.join('sp-bridge'), { recursive: true });
            writeFileSync(
                app.dir.join('sp-bridge', 'journal.json'),
                JSON.stringify({
                    format: 'injust-releases/sp-journal',
                    version: 1,
                    epoch: 'k3Jd9aQe',
                    plugin: '1.0.0',
                    sp: '17.1.7',
                    writtenAt: '2027-08-20T07:10:00.000Z',
                    feedSeen: { instance, seq: 1, at: '2027-08-20T07:05:00.000Z' },
                    events: [{ seq: 1, item: `post:${await rk('2027-09-01')}`, type: 'done', at: '2027-08-20T07:00:00.000Z', instance }],
                }),
            );
            expect(await app.kernel.handlers.applyTaskJournal.handle()).toMatchObject({ applied: 1 });
            expect(clip(await app.data('show-footage', {}), 'snh_gtr_take1.mov')).toMatchObject({ state: 'used', usedOn: '2027-09-01' });
        });
    });
});
