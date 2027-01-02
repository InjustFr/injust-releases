import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STAGE_KEYS } from '../../../../src/main/Studio/Domain/StageKey';
import { CatalogRows } from '../../../support/CatalogRows';
import { createTempDir } from '../../../support/TempDir';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';

const UNKNOWN_ID = '01J9ZQ3W4X5Y6Z7A8B9C0D1E2F';

const editRequest = (id: string) => ({
    id,
    title: 'She Needs Help',
    bpm: null,
    key: null,
    tuning: null,
    durationSeconds: null,
    isrc: null,
    notes: null,
});

describe('Song use cases', () => {
    let app: TestKernel;
    let studio: Studio;
    let rows: CatalogRows;

    beforeEach(() => {
        app = TestKernel.boot();
        studio = new Studio(app);
        rows = new CatalogRows(app.kernel.database);
    });

    afterEach(() => {
        app.close();
    });

    describe('choose-song-take and choose-song-closeness', () => {
        it('set and clear one field without touching anything else', async () => {
            const id = await studio.createSong();
            await app.data('edit-song', { ...editRequest(id), notes: `Keep\n\nthe  riff ${'x'.repeat(300)}` });
            const before = await app.data('show-song', { id });
            await app.data('choose-song-take', { songId: id, take: 'like' });
            const after = await app.data('choose-song-closeness', { songId: id, closeness: 'nearly_there' });
            expect(after).toEqual({ ...before, take: 'like', closeness: 'nearly_there' });
            expect(after.notesStart).toHaveLength(200);
            expect(after.notesStart?.startsWith('Keep the riff x')).toBe(true);
            await app.data('shelve-song', { id });
            const cleared = await app.data('choose-song-take', { songId: id, take: null });
            expect(cleared).toMatchObject({ take: null, closeness: 'nearly_there', state: 'shelved' });
        });

        it('writes nothing for the value already stored, and refuses unknown values and songs', async () => {
            const id = await studio.createSong();
            const before = await app.data('show-song', { id });
            app.clock.advance(60_000);
            expect(await app.data('choose-song-take', { songId: id, take: null })).toEqual(before);
            expect((await app.invoke('choose-song-take', { songId: id, take: 'love' })).ok).toBe(false);
            expect((await app.invoke('choose-song-closeness', { songId: id, closeness: 'done' })).ok).toBe(false);
            expect((await app.invoke('choose-song-take', { songId: UNKNOWN_ID, take: 'like' })).ok).toBe(false);
            expect(await app.data('show-song', { id })).toEqual(before);
        });
    });

    describe('list-songs', () => {
        it('lists nothing at first, with today', async () => {
            expect(await app.data('list-songs', {})).toEqual({ today: '2026-10-08', songs: [] });
        });

        it('lists every song, shelved included, newest first, with its summary', async () => {
            const first = await studio.createSong('Dark Anger');
            app.clock.advance(60_000);
            const second = await studio.createSong('She Needs Help');
            await app.data('shelve-song', { id: first });
            const list = await app.data('list-songs', {});
            expect(list.songs.map((song) => song.id)).toEqual([second, first]);
            const ideation = await studio.stage(second, 'ideation');
            expect(list.songs[0]).toEqual({
                id: second,
                title: 'She Needs Help',
                state: 'idea',
                released: false,
                progress: 0,
                currentStage: { id: ideation.id, key: 'ideation', title: null, status: 'todo', position: 0 },
                stageCount: 13,
                durationSeconds: null,
                releases: [],
                neededBy: null,
                hasFinalMaster: false,
                take: null,
                closeness: null,
                notesStart: null,
                createdAt: '2026-10-08T07:01:00.000Z',
                videoViews: null,
            });
            expect(list.songs[1]?.state).toBe('shelved');
        });

        it('names the releases of each song, the scheduled ones first, and flags released songs', async () => {
            const song = await studio.createSong();
            const other = await studio.createSong('Break Me');
            const ep = rows.release({ title: 'Untitled EP', type: 'ep', releaseOn: '2027-09-17' });
            const single = rows.release({ title: 'She Needs Help', type: 'single', releaseOn: '2026-10-08', parentId: ep });
            const live = rows.release({ title: 'Live EP', type: 'ep', releaseOn: null });
            rows.tracks(live, [song]);
            rows.tracks(ep, [other, song]);
            rows.tracks(single, [song]);
            const list = await app.data('list-songs', {});
            const summary = list.songs.find((candidate) => candidate.id === song);
            expect(summary?.released).toBe(true);
            expect(summary?.releases).toEqual([
                { id: single, title: 'She Needs Help', type: 'single', tone: 'berry', releaseOn: '2026-10-08', out: true },
                { id: ep, title: 'Untitled EP', type: 'ep', tone: 'berry', releaseOn: '2027-09-17', out: false },
                { id: live, title: 'Live EP', type: 'ep', tone: 'berry', releaseOn: null, out: false },
            ]);
            expect(list.songs.find((candidate) => candidate.id === other)?.released).toBe(false);
            expect((await studio.song(song)).releases.map((release) => release.id)).toEqual([single, ep, live]);
        });
    });

    describe('show-song', () => {
        it('shows the song with its stages and facts', async () => {
            const id = await studio.createSong();
            const song = await studio.song(id);
            expect(song).toMatchObject({
                id,
                title: 'She Needs Help',
                today: '2026-10-08',
                state: 'idea',
                progress: 0,
                bpm: null,
                key: null,
                tuning: null,
                isrc: null,
                notes: null,
                shelvedAt: null,
                updatedAt: '2026-10-08T07:00:00.000Z',
                masters: [],
                files: [],
                finalMasterId: null,
            });
            expect(song.stages.map((stage) => stage.key)).toEqual([...STAGE_KEYS]);
            expect(song.stages[4]).toEqual({
                id: song.stages[4]?.id,
                key: 'lyrics',
                title: null,
                position: 4,
                status: 'todo',
                notes: null,
                startedAt: null,
                completedAt: null,
                locked: 'lyrics_before_melody',
                neededBy: null,
                files: [],
            });
            expect(song.stages.filter((stage) => stage.locked !== null)).toHaveLength(1);
        });

        it('reports a missing song and a malformed id', async () => {
            expect(await app.invoke('show-song', { id: UNKNOWN_ID })).toEqual({
                ok: false,
                error: { type: 'shared.not_found.song', params: { id: UNKNOWN_ID }, violations: [] },
            });
            expect(await app.invoke('show-song', { id: 'nope' })).toEqual({
                ok: false,
                error: { type: 'validation', params: {}, violations: [{ path: 'id', key: 'invalid_id' }] },
            });
        });
    });

    describe('create-song', () => {
        it('creates a song with the 13 default stages, all to do', async () => {
            const created = await app.data('create-song', { title: '  Never   Good Enough ' });
            const song = await studio.song(created.id);
            expect(song.title).toBe('Never Good Enough');
            expect(song.stages.every((stage) => stage.status === 'todo')).toBe(true);
            expect(song.stages.map((stage) => stage.position)).toEqual([...Array(13).keys()]);
            expect(rows.count('stages')).toBe(13);
        });

        it('refuses an empty or too long title', async () => {
            expect(await app.invoke('create-song', { title: '   ' })).toEqual({
                ok: false,
                error: { type: 'validation', params: {}, violations: [{ path: 'title', key: 'required' }] },
            });
            expect(await app.invoke('create-song', { title: 'x'.repeat(121) })).toEqual({
                ok: false,
                error: { type: 'validation', params: {}, violations: [{ path: 'title', key: 'too_long' }] },
            });
            expect(rows.count('songs')).toBe(0);
        });
    });

    describe('edit-song', () => {
        it('records the title, the traits, the ISRC and the notes', async () => {
            const id = await studio.createSong();
            app.clock.advance(1000);
            const song = await app.data('edit-song', {
                id,
                title: 'She Needs Help ',
                bpm: 142.456,
                key: 'D:minor',
                tuning: ' Drop C ',
                durationSeconds: 252,
                isrc: 'fr-x20-26-12345',
                notes: 'The chorus still sits too low.',
            });
            expect(song).toMatchObject({
                title: 'She Needs Help',
                bpm: 142.46,
                key: 'D:minor',
                tuning: 'Drop C',
                durationSeconds: 252,
                isrc: 'FRX202612345',
                notes: 'The chorus still sits too low.',
                updatedAt: '2026-10-08T07:00:01.000Z',
            });
            const cleared = await app.data('edit-song', { ...editRequest(id), key: '', isrc: '', tuning: '' });
            expect(cleared).toMatchObject({ bpm: null, key: null, tuning: null, durationSeconds: null, isrc: null, notes: null });
        });

        it('refuses out-of-range traits and malformed codes with their params', async () => {
            const id = await studio.createSong();
            const error = async (patch: Record<string, unknown>) => {
                const envelope = await app.invoke('edit-song', { ...editRequest(id), ...patch });
                return envelope.ok ? null : envelope.error;
            };
            expect(await error({ bpm: 401 })).toEqual({ type: 'song.invalid_bpm', params: { bpm: 401 }, violations: [] });
            expect(await error({ key: 'H:major' })).toEqual({ type: 'song.unknown_key', params: { key: 'H:major' }, violations: [] });
            expect(await error({ durationSeconds: 6000 })).toEqual({ type: 'song.invalid_duration', params: {}, violations: [] });
            expect(await error({ durationSeconds: 12.5 })).toEqual({ type: 'song.invalid_duration', params: {}, violations: [] });
            expect(await error({ isrc: 'FRX2026' })).toEqual({ type: 'song.invalid_isrc', params: { isrc: 'FRX2026' }, violations: [] });
            expect(await error({ tuning: 'x'.repeat(41) })).toEqual({
                type: 'validation',
                params: {},
                violations: [{ path: 'tuning', key: 'too_long' }],
            });
            expect(await error({ bpm: '120' })).toEqual({
                type: 'validation',
                params: {},
                violations: [{ path: 'bpm', key: 'invalid_number' }],
            });
            expect(await error({ title: 'Changed', bpm: 0 })).toEqual({ type: 'song.invalid_bpm', params: { bpm: 0 }, violations: [] });
            expect((await studio.song(id)).title).toBe('She Needs Help');
        });

        it('refuses an ISRC that already belongs to another song, and keeps it on its own song', async () => {
            const first = await studio.createSong('Break Me');
            const second = await studio.createSong();
            await app.data('edit-song', { ...editRequest(first), title: 'Break Me', isrc: 'FRX202612345' });
            expect(await app.invoke('edit-song', { ...editRequest(second), isrc: 'FR-X20-26-12345' })).toEqual({
                ok: false,
                error: { type: 'song.duplicate_isrc', params: { isrc: 'FRX202612345', song: 'Break Me' }, violations: [] },
            });
            const again = await app.data('edit-song', { ...editRequest(first), title: 'Break Me', isrc: 'FRX202612345', bpm: 90 });
            expect(again.isrc).toBe('FRX202612345');
            expect(again.bpm).toBe(90);
        });

        it('reports a missing song', async () => {
            expect(await app.invoke('edit-song', editRequest(UNKNOWN_ID))).toMatchObject({
                ok: false,
                error: { type: 'shared.not_found.song' },
            });
        });
    });

    describe('delete-song', () => {
        it('removes the song from every tracklist, singles included, and keeps the releases', async () => {
            const lead = await studio.createSong('Life Goes Up');
            const song = await studio.createSong();
            const last = await studio.createSong('Never Good Enough');
            const ep = rows.release({ title: 'Untitled EP', type: 'ep', releaseOn: '2027-09-17' });
            const single = rows.release({ title: 'She Needs Help', type: 'single', releaseOn: '2027-07-30', parentId: ep });
            rows.tracks(ep, [lead, song, last]);
            rows.tracks(single, [song]);
            const mixing = await studio.stage(song, 'mixing');
            rows.link({ kind: 'mix', target: { type: 'stage', id: mixing.id }, path: '/Music/Injust/She Needs Help/Mix 3.wav' });
            rows.link({ kind: 'master', target: { type: 'song', id: song }, path: '/Music/Injust/She Needs Help/Master 2.wav' });
            app.clock.advance(5000);

            expect(await app.invoke('delete-song', { id: song })).toEqual({ ok: true, data: null });

            expect(rows.tracklist(ep)).toEqual([
                { songId: lead, position: 1 },
                { songId: last, position: 2 },
            ]);
            expect(rows.tracklist(single)).toEqual([]);
            expect(rows.releaseFacts(single)).toEqual({ parentId: ep, updatedAt: '2026-10-08T07:00:05.000Z' });
            expect(rows.releaseFacts(ep)?.updatedAt).toBe('2026-10-08T07:00:05.000Z');
            expect(rows.count('stages')).toBe(26);
            expect(rows.count('file_links')).toBe(0);
            expect((await app.invoke('show-song', { id: song })).ok).toBe(false);
            expect((await app.data('list-songs', {})).songs.map((summary) => summary.id)).toEqual([last, lead]);
        });

        it('reports a missing song', async () => {
            expect(await app.invoke('delete-song', { id: UNKNOWN_ID })).toMatchObject({
                ok: false,
                error: { type: 'shared.not_found.song' },
            });
        });
    });

    describe('shelve-song and unshelve-song', () => {
        it('shelves a song that is on no upcoming release, and unshelves it', async () => {
            const id = await studio.createSong();
            const out = rows.release({ title: 'I’m not okay', type: 'ep', releaseOn: '2025-05-16' });
            rows.tracks(out, [id]);
            const shelved = await app.data('shelve-song', { id });
            expect(shelved.state).toBe('shelved');
            expect(shelved.shelvedAt).toBe('2026-10-08T07:00:00.000Z');
            const unshelved = await app.data('unshelve-song', { id });
            expect(unshelved.state).toBe('idea');
            expect(unshelved.shelvedAt).toBeNull();
            expect((await app.data('unshelve-song', { id })).shelvedAt).toBeNull();
        });

        it('refuses to shelve a song on a release that is not out, scheduled or not', async () => {
            const id = await studio.createSong();
            const upcoming = rows.release({ title: 'Untitled EP', type: 'ep', releaseOn: '2026-10-09' });
            rows.tracks(upcoming, [id]);
            expect(await app.invoke('shelve-song', { id })).toEqual({
                ok: false,
                error: { type: 'song.on_upcoming_release', params: { release: 'Untitled EP' }, violations: [] },
            });
            const other = await studio.createSong('Break Me');
            rows.tracks(rows.release({ title: 'Someday', type: 'album', releaseOn: null }), [other]);
            expect(await app.invoke('shelve-song', { id: other })).toMatchObject({
                ok: false,
                error: { type: 'song.on_upcoming_release', params: { release: 'Someday' } },
            });
            expect((await studio.song(id)).shelvedAt).toBeNull();
        });

        it('counts a release out on its release day', async () => {
            const id = await studio.createSong();
            rows.tracks(rows.release({ title: 'Today', type: 'single', releaseOn: '2026-10-08' }), [id]);
            expect((await app.data('shelve-song', { id })).state).toBe('shelved');
        });
    });

    describe('set-stage-status', () => {
        it('updates the stage, its timestamps, the progress and the current stage', async () => {
            const id = await studio.createSong();
            await studio.setStage(id, 'ideation', 'done');
            app.clock.advance(1000);
            const song = await studio.setStage(id, 'composition', 'in_progress');
            expect(song.progress).toBe(11);
            expect(song.state).toBe('in_progress');
            expect(song.currentStage?.key).toBe('composition');
            expect(song.stages[0]).toMatchObject({
                status: 'done',
                startedAt: '2026-10-08T07:00:00.000Z',
                completedAt: '2026-10-08T07:00:00.000Z',
            });
            expect(song.stages[1]).toMatchObject({ status: 'in_progress', startedAt: '2026-10-08T07:00:01.000Z', completedAt: null });
        });

        it('enforces the softened lyrics gate with both translated errors', async () => {
            const id = await studio.createSong();
            const lyrics = (await studio.stage(id, 'lyrics')).id;
            expect(await app.invoke('set-stage-status', { stageId: lyrics, status: 'in_progress' })).toEqual({
                ok: false,
                error: { type: 'stage.lyrics_before_melody', params: {}, violations: [] },
            });
            await studio.setStage(id, 'vocal_melody', 'in_progress');
            const started = await app.data('set-stage-status', { stageId: lyrics, status: 'in_progress' });
            expect(started.stages.find((stage) => stage.key === 'lyrics')).toMatchObject({
                status: 'in_progress',
                locked: 'lyrics_done_before_melody',
            });
            expect(await app.invoke('set-stage-status', { stageId: lyrics, status: 'done' })).toEqual({
                ok: false,
                error: { type: 'stage.lyrics_done_before_melody', params: {}, violations: [] },
            });
            await studio.setStage(id, 'vocal_melody', 'done');
            const done = await app.data('set-stage-status', { stageId: lyrics, status: 'done' });
            expect(done.stages.find((stage) => stage.key === 'lyrics')).toMatchObject({ status: 'done', locked: null });
        });

        it('reports an unknown stage and an unknown status', async () => {
            expect(await app.invoke('set-stage-status', { stageId: UNKNOWN_ID, status: 'done' })).toEqual({
                ok: false,
                error: { type: 'shared.not_found.stage', params: { id: UNKNOWN_ID }, violations: [] },
            });
            expect(await app.invoke('set-stage-status', { stageId: UNKNOWN_ID, status: 'finished' })).toEqual({
                ok: false,
                error: { type: 'validation', params: {}, violations: [{ path: 'status', key: 'invalid_choice' }] },
            });
        });
    });

    describe('add-stage, rename-stage, describe-stage, reorder-stages', () => {
        it('restores a removed custom stage in one command, with its status and notes (Undo)', async () => {
            const id = await studio.createSong();
            const song = await app.data('add-stage', {
                songId: id,
                title: 'Re-amp',
                position: 7,
                status: 'in_progress',
                notes: 'Use the Vox.',
            });
            expect(song.stages[7]).toMatchObject({ key: null, title: 'Re-amp', position: 7, status: 'in_progress', notes: 'Use the Vox.' });
        });

        it('adds a custom stage at a position or at the end', async () => {
            const id = await studio.createSong();
            const song = await app.data('add-stage', { songId: id, title: ' Re-amp ', position: 7 });
            expect(song.stages[7]).toMatchObject({ key: null, title: 'Re-amp', position: 7, status: 'todo' });
            expect(song.stages[8]?.key).toBe('drums_programming');
            const appended = await app.data('add-stage', { songId: id, title: 'Video', position: null });
            expect(appended.stages.at(-1)).toMatchObject({ title: 'Video', position: 14 });
            expect(await app.invoke('add-stage', { songId: id, title: ' ', position: null })).toEqual({
                ok: false,
                error: { type: 'validation', params: {}, violations: [{ path: 'title', key: 'required' }] },
            });
            expect(await app.invoke('add-stage', { songId: UNKNOWN_ID, title: 'Video', position: null })).toMatchObject({
                ok: false,
                error: { type: 'shared.not_found.song' },
            });
        });

        it('renames a stage, restores a template name and refuses an empty custom name', async () => {
            const id = await studio.createSong();
            const mixing = (await studio.stage(id, 'mixing')).id;
            expect((await app.data('rename-stage', { stageId: mixing, title: 'Mix in Logic' })).stages[11]?.title).toBe('Mix in Logic');
            expect((await app.data('rename-stage', { stageId: mixing, title: '' })).stages[11]?.title).toBeNull();
            const custom = (await app.data('add-stage', { songId: id, title: 'Video', position: null })).stages.at(-1)?.id ?? '';
            expect(await app.invoke('rename-stage', { stageId: custom, title: null })).toEqual({
                ok: false,
                error: { type: 'stage.empty_title', params: {}, violations: [] },
            });
            expect(await app.invoke('rename-stage', { stageId: custom, title: 'x'.repeat(61) })).toMatchObject({
                ok: false,
                error: { type: 'validation', violations: [{ path: 'title', key: 'too_long' }] },
            });
        });

        it('describes a stage', async () => {
            const id = await studio.createSong();
            const mixing = (await studio.stage(id, 'mixing')).id;
            expect((await app.data('describe-stage', { stageId: mixing, notes: ' Vocals louder. ' })).stages[11]?.notes).toBe(
                'Vocals louder.',
            );
            expect((await app.data('describe-stage', { stageId: mixing, notes: null })).stages[11]?.notes).toBeNull();
        });

        it('reorders the stages only when every stage is listed once', async () => {
            const id = await studio.createSong();
            const ids = (await studio.song(id)).stages.map((stage) => stage.id);
            const reversed = [...ids].reverse();
            const song = await app.data('reorder-stages', { songId: id, stageIds: reversed });
            expect(song.stages.map((stage) => stage.id)).toEqual(reversed);
            expect(song.stages.map((stage) => stage.position)).toEqual([...Array(13).keys()]);
            expect(await app.invoke('reorder-stages', { songId: id, stageIds: [ids[0], ...ids.slice(0, -1)] })).toEqual({
                ok: false,
                error: { type: 'stage.order_mismatch', params: {}, violations: [] },
            });
            expect(
                await app.invoke('reorder-stages', { songId: id, stageIds: Array.from({ length: 61 }, () => UNKNOWN_ID) }),
            ).toMatchObject({
                ok: false,
                error: { type: 'validation', violations: [{ path: 'stageIds', key: 'too_many' }] },
            });
            expect((await studio.song(id)).stages.map((stage) => stage.id)).toEqual(reversed);
        });
    });

    describe('remove-stage', () => {
        it('removes the stage and moves its file links to the song, without duplicates', async () => {
            const id = await studio.createSong();
            const mixing = (await studio.stage(id, 'mixing')).id;
            const moved = rows.link({ kind: 'mix', target: { type: 'stage', id: mixing }, path: '/Music/Injust/She Needs Help/Mix 3.wav' });
            const twice = '/Music/Injust/She Needs Help/Mix 2.wav';
            rows.link({ kind: 'mix', target: { type: 'song', id }, path: twice });
            const duplicate = rows.link({ kind: 'mix', target: { type: 'stage', id: mixing }, path: twice });
            await app.data('edit-file-link', { linkId: moved, label: 'Club mix', kind: 'mix', version: 3 });
            const song = await app.data('remove-stage', { stageId: mixing });
            expect(song.stages.map((stage) => stage.key)).toEqual(STAGE_KEYS.filter((key) => key !== 'mixing'));
            expect(song.stages.map((stage) => stage.position)).toEqual([...Array(12).keys()]);
            expect(rows.linkTarget(moved)).toEqual({ songId: id, stageId: null });
            expect((await studio.song(id)).files.find((file) => file.id === moved)).toMatchObject({
                kind: 'mix',
                label: 'Club mix',
                version: 3,
            });
            expect(rows.linkTarget(duplicate)).toBeNull();
            expect(rows.count('file_links')).toBe(2);
            expect(rows.count('stages')).toBe(12);
            expect(await app.invoke('remove-stage', { stageId: mixing })).toMatchObject({
                ok: false,
                error: { type: 'shared.not_found.stage' },
            });
        });
    });

    describe('complete-song-stages', () => {
        it('completes every open stage, the vocal melody first', async () => {
            const id = await studio.createSong();
            const ids = (await studio.song(id)).stages.map((stage) => stage.id);
            const lyrics = (await studio.stage(id, 'lyrics')).id;
            await app.data('reorder-stages', { songId: id, stageIds: [lyrics, ...ids.filter((stageId) => stageId !== lyrics)] });
            await studio.setStage(id, 'arrangement', 'skipped');
            const song = await app.data('complete-song-stages', { songId: id });
            expect(song.state).toBe('finished');
            expect(song.progress).toBe(100);
            expect(song.currentStage).toBeNull();
            expect(song.stages.filter((stage) => stage.status === 'done')).toHaveLength(12);
            expect(song.stages.find((stage) => stage.key === 'arrangement')?.status).toBe('skipped');
        });
    });

    describe('choose-final-master', () => {
        it('chooses a master linked to the song, clears it, and loses it when the link goes', async () => {
            const id = await studio.createSong();
            const master = rows.link({ kind: 'master', target: { type: 'song', id }, path: '/Nextcloud/Injust/SNH - Mastering03.wav' });
            const chosen = await app.data('choose-final-master', { songId: id, linkId: master });
            expect(chosen.finalMasterId).toBe(master);
            expect(chosen.hasFinalMaster).toBe(true);
            expect((await app.data('choose-final-master', { songId: id, linkId: null })).finalMasterId).toBeNull();
            await app.data('choose-final-master', { songId: id, linkId: master });
            rows.unlink(master);
            const song = await studio.song(id);
            expect(song.finalMasterId).toBeNull();
            expect(song.hasFinalMaster).toBe(false);
        });

        it('refuses a link that is not a master of this song, and an unknown link', async () => {
            const id = await studio.createSong();
            const other = await studio.createSong('Break Me');
            const mastering = (await studio.stage(id, 'mastering')).id;
            const refused = [
                rows.link({ kind: 'mix', target: { type: 'song', id }, path: '/Music/Injust/SNH Mix 3.wav' }),
                rows.link({ kind: 'master', target: { type: 'stage', id: mastering }, path: '/Music/Injust/SNH Master 1.wav' }),
                rows.link({ kind: 'master', target: { type: 'song', id: other }, path: '/Music/Injust/Break me_Master02.wav' }),
            ];
            for (const linkId of refused) {
                expect(await app.invoke('choose-final-master', { songId: id, linkId })).toEqual({
                    ok: false,
                    error: { type: 'song.final_master_not_linked', params: {}, violations: [] },
                });
            }
            expect(await app.invoke('choose-final-master', { songId: id, linkId: UNKNOWN_ID })).toEqual({
                ok: false,
                error: { type: 'shared.not_found.file', params: { id: UNKNOWN_ID }, violations: [] },
            });
            expect((await studio.song(id)).finalMasterId).toBeNull();
        });
    });

    it('keeps songs and stages across restarts', async () => {
        const data = createTempDir();
        let first: TestKernel | null = null;
        let second: TestKernel | null = null;
        try {
            first = TestKernel.boot({ userDataDir: data.path });
            const firstStudio = new Studio(first);
            const id = await firstStudio.createSong();
            await first.data('add-stage', { songId: id, title: 'Video', position: 0 });
            await firstStudio.setStage(id, 'vocal_melody', 'in_progress');
            const before = await firstStudio.song(id);
            first.close();
            first = null;
            second = TestKernel.boot({ userDataDir: data.path });
            expect(await new Studio(second).song(id)).toEqual(before);
        } finally {
            first?.close();
            second?.close();
            data.dispose();
        }
    });
});
