import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PostView, PublishingView } from '../../../../src/contract/views';
import { PERFORMANCE_SERIES_ID } from '../../../../src/main/Infrastructure/Persistence/Sqlite/SeriesSeed';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';

const failure = (type: string, params: Record<string, unknown> = {}) => ({ ok: false, error: { type, params, violations: [] } });

const post = (view: PublishingView, key: string): PostView => {
    const found = [...view.missed, ...view.posts].find((candidate) => candidate.key === key);
    if (found === undefined) {
        throw new Error(`No post ${key}`);
    }
    return found;
};

describe('Publishing use cases', () => {
    let app: TestKernel;
    let studio: Studio;
    let dm: string;
    let lsfu: string;
    let single: string;

    beforeEach(async () => {
        app = TestKernel.boot({ now: '2027-07-01T09:00:00+02:00' });
        studio = new Studio(app);
        dm = await studio.createSong('Darkest Memories');
        lsfu = await studio.createSong('Life’s So Fucked Up');
        single = await studio.createRelease('Life’s So Fucked Up', 'single', '2027-07-30');
        await studio.addTrack(single, lsfu);
        await app.data('start-promotion', { songId: dm, on: '2027-07-01' });
    });

    afterEach(() => {
        app.close();
    });

    describe('show-publishing', () => {
        it('lists the posts from today to the horizon, the songs in rotation, the shoots and the release days', async () => {
            const view = await app.data('show-publishing', {});
            expect([view.today, view.weekEnd, view.nextWeekEnd, view.horizon]).toEqual([
                '2027-07-01',
                '2027-07-02',
                '2027-07-09',
                '2027-08-26',
            ]);
            expect(view.settings).toEqual({
                everyDays: 2,
                dayBefore: 1,
                releaseDay: 3,
                dayAfter: 1,
                platforms: ['instagram', 'tiktok', 'youtube_shorts'],
                shootBatch: 20,
            });
            expect(view.missed).toEqual([]);
            const today = post(view, 'r:2027-07-01');
            expect([today.origin, today.song?.title, today.kind, today.status, today.recorded, today.deletable, today.resettable]).toEqual([
                'rhythm',
                'Darkest Memories',
                'performance',
                'todo',
                false,
                false,
                false,
            ]);
            const cover = view.posts.find((candidate) => candidate.origin === 'step');
            expect([cover?.day, cover?.kind, cover?.song?.title, cover?.step?.templateKey, cover?.release?.id]).toEqual([
                '2027-07-09',
                'cover_reveal',
                'Life’s So Fucked Up',
                'cover_reveal',
                single,
            ]);
            expect(
                view.posts.filter((candidate) => candidate.origin === 'week').map((candidate) => [candidate.day, candidate.moment]),
            ).toEqual([
                ['2027-07-29', 'eve'],
                ['2027-07-30', 'morning'],
                ['2027-07-30', 'midday'],
                ['2027-07-30', 'evening'],
                ['2027-07-31', 'day_after'],
            ]);
            expect(view.songs.map((song) => [song.song.title, song.state, song.since, song.joinsOn, song.joinsWith?.id ?? null])).toEqual([
                ['Darkest Memories', 'active', '2027-07-01', null, null],
                ['Life’s So Fucked Up', 'waiting', null, '2027-07-09', single],
            ]);
            expect(view.songs[0]?.nextPost?.key).toBe('r:2027-07-01');
            expect(view.stopped).toEqual([]);
            expect(view.shoots.map((shoot) => [shoot.step.templateKey, shoot.step.deadline, shoot.step.late])).toEqual([
                ['photo_shoot', '2027-06-25', true],
            ]);
            expect(view.shoots[0]?.sharedWith).toEqual([]);
            expect(view.releaseDays).toEqual([{ day: '2027-07-30', releases: [expect.objectContaining({ id: single }) as unknown] }]);
        });
    });

    describe('start-promotion and stop-promotion (M3, M4)', () => {
        it('stops a song today and Undo starts it again on the same day, restoring the marks', async () => {
            app.clock.set('2027-07-12T09:00:00+02:00');
            const stopped = await app.data('stop-promotion', { songId: dm, on: '2027-07-12' });
            expect(stopped.stopped.map((song) => [song.song.title, song.stoppedOn])).toEqual([['Darkest Memories', '2027-07-12']]);
            expect(
                stopped.posts.filter((candidate) => candidate.origin === 'rhythm').every((candidate) => candidate.song?.id === lsfu),
            ).toBe(true);
            const back = await app.data('start-promotion', { songId: dm, on: '2027-07-12' });
            expect(back.songs.find((song) => song.song.id === dm)).toMatchObject({ state: 'active', since: '2027-07-01', stopsOn: null });
            expect(app.kernel.database.all('SELECT day, mark FROM promotion_marks')).toEqual([{ day: '2027-07-01', mark: 'start' }]);
        });

        it('stopping on the day a song was promoted takes the promotion back', async () => {
            const view = await app.data('stop-promotion', { songId: dm, on: '2027-07-01' });
            expect([view.songs.some((song) => song.song.id === dm), view.stopped]).toEqual([false, []]);
            expect(app.kernel.database.all('SELECT * FROM promotion_marks')).toEqual([]);
        });

        it('stops a song on a day ahead and keeps it in rotation until then', async () => {
            const view = await app.data('stop-promotion', { songId: dm, on: '2027-12-10' });
            expect(view.songs[0]).toMatchObject({ state: 'active', stopsOn: '2027-12-10' });
            const kept = await app.data('start-promotion', { songId: dm, on: '2027-12-10' });
            expect(kept.songs[0]).toMatchObject({ state: 'active', stopsOn: null });
        });

        it('refuses a day outside today to a year ahead, a shelved song and an unknown song', async () => {
            expect(await app.invoke('start-promotion', { songId: lsfu, on: '2027-06-30' })).toEqual(failure('promotion.day_out_of_range'));
            expect(await app.invoke('stop-promotion', { songId: dm, on: '2028-07-01' })).toEqual(failure('promotion.day_out_of_range'));
            const idea = await studio.createSong('Idea');
            await app.data('shelve-song', { id: idea });
            expect(await app.invoke('start-promotion', { songId: idea, on: '2027-07-01' })).toEqual(
                failure('promotion.song_shelved', { song: 'Idea' }),
            );
            expect((await app.invoke('start-promotion', { songId: '01J9ZQ3W4X5Y6Z7A8B9C0D0099', on: '2027-07-01' })).ok).toBe(false);
        });
    });

    describe('set-post-status (V8)', () => {
        it('records a generated post with its planned day, song and kind, and changes it in place', async () => {
            const done = await app.data('set-post-status', { key: 'r:2027-07-01', status: 'done' });
            expect(post(done, 'r:2027-07-01')).toMatchObject({ status: 'done', recorded: true, song: { id: dm }, kind: 'performance' });
            expect(app.kernel.database.all('SELECT slot, day, song_id, kind, status, series_id FROM posts')).toEqual([
                {
                    slot: 'r:2027-07-01',
                    day: '2027-07-01',
                    song_id: dm,
                    kind: 'performance',
                    status: 'done',
                    series_id: PERFORMANCE_SERIES_ID,
                },
            ]);
            const reopened = await app.data('set-post-status', { key: 'r:2027-07-01', status: 'todo' });
            expect(post(reopened, 'r:2027-07-01')).toMatchObject({ status: 'todo', completedAt: null, resettable: true });
        });

        it('stores nothing when a generated post goes to do', async () => {
            await app.data('set-post-status', { key: 'r:2027-07-03', status: 'todo' });
            expect(app.kernel.database.all('SELECT * FROM posts')).toEqual([]);
        });

        it('refuses a key the plan does not generate and a posting-step key', async () => {
            expect(await app.invoke('set-post-status', { key: 'r:2027-07-02', status: 'done' })).toEqual(
                failure('shared.not_found.post', { id: 'r:2027-07-02' }),
            );
            const step = (await studio.planStep(single, 'cover_reveal')).id;
            expect((await app.invoke('set-post-status', { key: `s:${step}`, status: 'done' })).ok).toBe(false);
        });

        it('lists an open posting step past its deadline as late, whatever its age, until it is ticked (V10)', async () => {
            await app.data('reschedule-release', { id: single, releaseOn: '2027-07-02', shiftSingles: false });
            const view = await app.data('show-publishing', {});
            const cover = view.late.find((candidate) => candidate.step?.templateKey === 'cover_reveal');
            expect([cover?.origin, cover?.day, cover?.late, cover?.missed]).toEqual(['step', '2027-06-11', true, false]);
            expect(view.missed.some((candidate) => candidate.origin === 'step')).toBe(false);
            expect(view.posts.some((candidate) => candidate.key === cover?.key)).toBe(false);
            const step = (await studio.planStep(single, 'cover_reveal')).id;
            await app.data('set-step-status', { stepId: step, status: 'done' });
            expect((await app.data('show-publishing', {})).late.some((candidate) => candidate.key === cover?.key)).toBe(false);
        });
    });

    describe('set-video-progress (V14)', () => {
        it('marks the next shoot shot in one command, cuts a video, and goes back', async () => {
            const before = await app.data('show-publishing', {});
            const shoot = before.nextShoot;
            const keys = shoot?.keys ?? [];
            expect([keys.length, keys[0], shoot?.day]).toEqual([20, 'r:2027-07-01', '2027-07-01']);
            expect(shoot?.videos.reduce((sum, video) => sum + video.count, 0)).toBe(20);
            const shot = await app.data('set-video-progress', { keys, progress: 'shot' });
            expect(post(shot, 'r:2027-07-01')).toMatchObject({ progress: 'shot', recorded: true, song: { id: dm }, kind: 'performance' });
            expect(shot.nextShoot?.keys.some((key) => keys.includes(key))).toBe(false);
            expect(
                app.kernel.database.all('SELECT count(DISTINCT shot_at) AS at, count(*) AS n FROM posts WHERE shot_at IS NOT NULL'),
            ).toEqual([{ at: 1, n: 20 }]);
            const cut = await app.data('set-video-progress', { keys: ['r:2027-07-01'], progress: 'cut' });
            expect(post(cut, 'r:2027-07-01').progress).toBe('cut');
            const back = await app.data('set-video-progress', { keys, progress: 'unshot' });
            expect(post(back, 'r:2027-07-01').progress).toBe('unshot');
            expect(back.nextShoot?.keys).toEqual(keys);
        });

        it('previews a shoot from a past day with the videos posted since, marks it on that day, and Undo removes it', async () => {
            const preview = await app.data('preview-shoot', { day: '2027-07-01' });
            expect([preview.day, preview.size, preview.videos[0]?.key]).toEqual(['2027-07-01', 20, 'r:2027-07-01']);
            await app.data('set-post-status', { key: 'r:2027-07-01', status: 'done' });
            const again = await app.data('preview-shoot', { day: '2027-07-01' });
            expect(again.videos[0]).toMatchObject({ key: 'r:2027-07-01', status: 'done', progress: 'unshot' });
            const keys = again.videos.slice(0, 4).map((video) => video.key);
            const marked = await app.data('mark-shoot', { day: '2027-06-28', keys });
            expect(post(marked, 'r:2027-07-01')).toMatchObject({ status: 'done', progress: 'shot' });
            expect(marked.nextShoot?.keys.some((key) => keys.includes(key))).toBe(false);
            expect(app.kernel.database.all('SELECT day FROM shoots')).toEqual([{ day: '2027-06-28' }]);
            expect(app.kernel.database.get('SELECT count(*) AS n FROM posts WHERE shoot_id IS NOT NULL')).toEqual({ n: 4 });
            expect((await app.data('preview-shoot', { day: '2027-07-01' })).videos.some((video) => keys.includes(video.key))).toBe(false);
            const back = await app.data('set-video-progress', { keys, progress: 'unshot' });
            expect(post(back, 'r:2027-07-01')).toMatchObject({ status: 'done', progress: 'unshot' });
            expect(app.kernel.database.all('SELECT day FROM shoots')).toEqual([]);
        });

        it('puts a shot video back in the next shoot when its song changes, and Undo shoots it again (V14)', async () => {
            const marked = await app.data('mark-shoot', { day: '2027-07-01', keys: ['r:2027-07-01', 'r:2027-07-03'] });
            const before = post(marked, 'r:2027-07-01');
            const other = before.song?.id === dm ? lsfu : dm;
            const edited = await app.data('edit-post', { key: before.key, songId: other, kind: null, title: null, notes: null });
            expect(post(edited, before.key)).toMatchObject({ song: { id: other }, progress: 'unshot' });
            expect(edited.nextShoot?.keys).toContain(before.key);
            expect(app.kernel.database.get('SELECT count(*) AS n FROM posts WHERE shoot_id IS NOT NULL')).toEqual({ n: 1 });
            const undone = await app.data('edit-post', {
                key: before.key,
                songId: before.song?.id ?? null,
                kind: null,
                title: null,
                notes: null,
                progress: 'shot',
            });
            expect(post(undone, before.key)).toMatchObject({ song: before.song, progress: 'shot' });
            expect(undone.nextShoot?.keys).not.toContain(before.key);
        });

        it('refuses a shoot ahead of today, more than a year back, or with no video', async () => {
            expect(await app.invoke('mark-shoot', { day: '2027-07-02', keys: ['r:2027-07-03'] })).toEqual(
                failure('shoot.day_out_of_range'),
            );
            expect(await app.invoke('mark-shoot', { day: '2026-06-30', keys: ['r:2027-07-03'] })).toEqual(
                failure('shoot.day_out_of_range'),
            );
            expect(await app.invoke('mark-shoot', { day: '2027-07-01', keys: [] })).toEqual(failure('shoot.empty'));
            expect(app.kernel.database.all('SELECT * FROM shoots')).toEqual([]);
        });

        it('shoots, cuts, edits and moves a posting step’s video like any video, its step keeping status, title and day', async () => {
            const step = (await studio.planStep(single, 'cover_reveal')).id;
            const key = `s:${step}`;
            expect((await app.data('show-publishing', {})).nextShoot?.keys).toContain(key);
            const shot = await app.data('mark-shoot', { day: '2027-07-01', keys: [key] });
            expect(post(shot, key)).toMatchObject({ origin: 'step', progress: 'shot', recorded: true, resettable: true, deletable: false });
            expect(shot.nextShoot?.keys).not.toContain(key);
            const cut = await app.data('set-video-progress', { keys: [key], progress: 'cut' });
            expect(post(cut, key).progress).toBe('cut');
            const edited = await app.data('edit-post', {
                key,
                songId: lsfu,
                kind: 'cover_reveal',
                title: 'Sleeve reveal',
                notes: 'Film the vinyl',
            });
            expect(post(edited, key)).toMatchObject({ song: { id: lsfu }, kind: 'cover_reveal', title: 'Sleeve reveal', progress: 'cut' });
            expect(await studio.planStep(single, 'cover_reveal')).toMatchObject({ title: 'Sleeve reveal', notes: 'Film the vinyl' });
            const moved = await app.data('move-post', { key, day: '2027-07-12' });
            expect(post(moved, key)).toMatchObject({ day: '2027-07-12', progress: 'cut', song: { id: lsfu } });
            expect(await studio.planStep(single, 'cover_reveal')).toMatchObject({ deadline: '2027-07-12', moved: true });
            await app.data('edit-post', {
                key,
                songId: dm,
                kind: 'cover_reveal',
                title: 'Sleeve reveal',
                notes: 'Film the vinyl',
                day: '2027-07-09',
                status: 'done',
            });
            expect(await studio.planStep(single, 'cover_reveal')).toMatchObject({ deadline: '2027-07-09', status: 'done' });
            expect((await app.invoke('delete-post', { key })).ok).toBe(false);
            const reset = await app.data('reset-post', { key });
            expect(post(reset, key)).toMatchObject({ song: { id: lsfu }, kind: 'cover_reveal', progress: 'unshot', recorded: false });
        });

        it('refuses a post the plan does not generate', async () => {
            expect(await app.invoke('set-video-progress', { keys: ['r:2027-07-02'], progress: 'shot' })).toEqual(
                failure('shared.not_found.post', { id: 'r:2027-07-02' }),
            );
        });
    });

    describe('edit-post, move-post, reset-post (V8)', () => {
        it('edits a generated post into a record, then sends it back to the plan', async () => {
            const edited = await app.data('edit-post', {
                key: 'r:2027-07-03',
                songId: lsfu,
                kind: 'milestone',
                title: '  Promo Card ',
                notes: 'Thank everyone',
            });
            expect(post(edited, 'r:2027-07-03')).toMatchObject({
                song: { id: lsfu },
                kind: 'milestone',
                title: 'Promo Card',
                notes: 'Thank everyone',
                resettable: true,
                deletable: false,
            });
            expect(
                await app.invoke('edit-post', {
                    key: 'r:2027-07-03',
                    songId: null,
                    kind: 'blooper',
                    title: null,
                    notes: null,
                    seriesId: null,
                }),
            ).toEqual(failure('post.empty'));
            const reset = await app.data('reset-post', { key: 'r:2027-07-03' });
            expect(post(reset, 'r:2027-07-03')).toMatchObject({ song: { id: dm }, recorded: false });
        });

        it('moves a post off its slot day and edits with a day and a status in one command', async () => {
            const moved = await app.data('move-post', { key: 'r:2027-07-03', day: '2027-07-04' });
            expect(post(moved, 'r:2027-07-03')).toMatchObject({ day: '2027-07-04', moved: true, plannedDay: '2027-07-03' });
            const undone = await app.data('edit-post', {
                key: 'r:2027-07-03',
                songId: dm,
                kind: 'gear_setup',
                title: null,
                notes: null,
                day: '2027-07-03',
                status: 'in_progress',
            });
            expect(post(undone, 'r:2027-07-03')).toMatchObject({ day: '2027-07-03', moved: false, status: 'in_progress' });
            expect(await app.invoke('move-post', { key: 'r:2027-07-03', day: '2028-07-02' })).toEqual(failure('post.day_out_of_range'));
        });

        it('swaps the days of two videos, each keeping its song and progress, and swaps them back', async () => {
            await app.data('set-video-progress', { keys: ['r:2027-07-05'], progress: 'cut' });
            const step = (await studio.planStep(single, 'cover_reveal')).id;
            const swapped = await app.data('swap-posts', { first: 'r:2027-07-03', second: 'r:2027-07-05' });
            const third = post(swapped, 'r:2027-07-03');
            const fifth = post(swapped, 'r:2027-07-05');
            expect([third.day, third.moved, fifth.day, fifth.moved, fifth.progress]).toEqual([
                '2027-07-05',
                true,
                '2027-07-03',
                true,
                'cut',
            ]);
            const withStep = await app.data('swap-posts', { first: `s:${step}`, second: 'r:2027-07-05' });
            expect(post(withStep, `s:${step}`).day).toBe('2027-07-03');
            expect(post(withStep, 'r:2027-07-05').day).toBe('2027-07-09');
            expect(await studio.planStep(single, 'cover_reveal')).toMatchObject({ deadline: '2027-07-03', moved: true });
            await app.data('swap-posts', { first: `s:${step}`, second: 'r:2027-07-05' });
            const back = await app.data('swap-posts', { first: 'r:2027-07-03', second: 'r:2027-07-05' });
            expect(post(back, 'r:2027-07-03')).toMatchObject({ day: '2027-07-03', moved: false });
            expect(post(back, 'r:2027-07-05')).toMatchObject({ day: '2027-07-05', moved: false, progress: 'cut' });
            expect(await app.invoke('swap-posts', { first: 'r:2027-07-03', second: 'r:2027-07-02' })).toEqual(
                failure('shared.not_found.post', { id: 'r:2027-07-02' }),
            );
        });

        it('saving a kept-closed release-week post with its own day keeps it unmoved and holding its rhythm day', async () => {
            const key = `w:${single}:-1:0`;
            await app.data('set-post-status', { key, status: 'done' });
            await app.data('reschedule-release', { id: single, releaseOn: '2027-08-06', shiftSingles: false });
            const before = await app.data('show-publishing', {});
            const kept = post(before, key);
            expect([kept.day, kept.moved, kept.status]).toEqual(['2027-07-29', false, 'done']);
            const saved = await app.data('edit-post', {
                key,
                songId: kept.song?.id ?? null,
                kind: kept.kind,
                title: kept.title,
                notes: kept.notes,
                day: '2027-07-29',
                status: 'done',
            });
            expect(post(saved, key)).toMatchObject({ day: '2027-07-29', moved: false, status: 'done' });
            expect(saved.posts.filter((candidate) => candidate.day === '2027-07-29').map((candidate) => candidate.key)).toEqual([key]);
        });
    });

    describe('add-post and delete-post', () => {
        it('adds a post with a title, deletes it, and refuses to delete a generated post', async () => {
            const added = await app.data('add-post', {
                day: '2027-07-02',
                songId: null,
                kind: 'milestone',
                title: 'Playlist add',
                notes: null,
                status: 'done',
            });
            const mine = added.posts.find((candidate) => candidate.origin === 'added');
            expect(mine).toMatchObject({ day: '2027-07-02', title: 'Playlist add', status: 'done', deletable: true });
            const deleted = await app.data('delete-post', { key: mine?.key });
            expect(deleted.posts.some((candidate) => candidate.origin === 'added')).toBe(false);
            await app.data('set-post-status', { key: 'r:2027-07-03', status: 'skipped' });
            expect(await app.invoke('delete-post', { key: 'r:2027-07-03' })).toEqual(failure('post.generated_not_deletable'));
            expect(await app.invoke('delete-post', { key: 'r:2027-07-05' })).toEqual(failure('post.generated_not_deletable'));
            expect(await app.invoke('add-post', { day: '2027-07-02', songId: null, kind: 'milestone', title: null, notes: null })).toEqual(
                failure('post.empty'),
            );
        });

        it('deletes a record the plan no longer generates', async () => {
            await app.data('set-post-status', { key: 'r:2027-07-03', status: 'in_progress' });
            await app.data('configure-publishing', {
                everyDays: 3,
                dayBefore: 1,
                releaseDay: 3,
                dayAfter: 1,
                platforms: ['instagram'],
                shootBatch: 20,
            });
            const view = await app.data('show-publishing', {});
            expect(post(view, 'r:2027-07-03')).toMatchObject({ outOfPlan: true, deletable: true, resettable: false });
            const deleted = await app.data('delete-post', { key: 'r:2027-07-03' });
            expect(deleted.posts.some((candidate) => candidate.key === 'r:2027-07-03')).toBe(false);
        });
    });

    describe('configure-publishing (A5)', () => {
        it('changes the settings and the computed posts', async () => {
            const settings = await app.data('configure-publishing', {
                everyDays: 3,
                dayBefore: 0,
                releaseDay: 2,
                dayAfter: 0,
                platforms: ['tiktok', 'instagram'],
                shootBatch: 12,
            });
            expect(settings.publishing).toEqual({
                everyDays: 3,
                dayBefore: 0,
                releaseDay: 2,
                dayAfter: 0,
                platforms: ['tiktok', 'instagram'],
                shootBatch: 12,
            });
            const view = await app.data('show-publishing', {});
            expect(view.posts.filter((candidate) => candidate.origin === 'week').map((candidate) => candidate.moment)).toEqual([
                'morning',
                'evening',
            ]);
            expect((await app.data('show-settings', {})).publishing.everyDays).toBe(3);
            expect(view.nextShoot?.keys).toHaveLength(12);
        });

        it('starts a new rhythm on the day it changes and keeps the earlier one on the days before (A5, V3)', async () => {
            app.clock.set('2027-07-11T09:00:00+02:00');
            const before = await app.data('show-publishing', {});
            await app.data('configure-publishing', {
                everyDays: 1,
                dayBefore: 1,
                releaseDay: 3,
                dayAfter: 1,
                platforms: ['instagram', 'tiktok', 'youtube_shorts'],
                shootBatch: 20,
            });
            const view = await app.data('show-publishing', {});
            expect(view.missed.map((candidate) => candidate.key)).toEqual(before.missed.map((candidate) => candidate.key));
            expect(view.missed.map((candidate) => candidate.key)).toEqual(['r:2027-07-01', 'r:2027-07-03', 'r:2027-07-05', 'r:2027-07-07']);
            expect(
                view.posts
                    .filter((candidate) => candidate.origin === 'rhythm')
                    .slice(0, 4)
                    .map((candidate) => candidate.day),
            ).toEqual(['2027-07-11', '2027-07-12', '2027-07-13', '2027-07-14']);
            app.clock.set('2027-07-20T09:00:00+02:00');
            await app.data('configure-publishing', {
                everyDays: 1,
                dayBefore: 0,
                releaseDay: 2,
                dayAfter: 0,
                platforms: ['tiktok'],
                shootBatch: 12,
            });
            expect((await app.data('show-publishing', {})).missed.map((candidate) => candidate.day)).toContain('2027-07-12');
        });

        it('refuses duplicate or missing platforms and counts out of range', async () => {
            expect(
                await app.invoke('configure-publishing', {
                    everyDays: 2,
                    dayBefore: 1,
                    releaseDay: 3,
                    dayAfter: 1,
                    platforms: [],
                    shootBatch: 20,
                }),
            ).toEqual(failure('preferences.invalid_platforms'));
            expect(
                await app.invoke('configure-publishing', {
                    everyDays: 2,
                    dayBefore: 1,
                    releaseDay: 3,
                    dayAfter: 1,
                    platforms: ['tiktok', 'tiktok'],
                    shootBatch: 20,
                }),
            ).toEqual(failure('preferences.invalid_platforms'));
            expect(
                (
                    await app.invoke('configure-publishing', {
                        everyDays: 8,
                        dayBefore: 1,
                        releaseDay: 3,
                        dayAfter: 1,
                        platforms: ['tiktok'],
                        shootBatch: 20,
                    })
                ).ok,
            ).toBe(false);
            expect(
                (
                    await app.invoke('configure-publishing', {
                        everyDays: 2,
                        dayBefore: 1,
                        releaseDay: 3,
                        dayAfter: 1,
                        platforms: ['tiktok'],
                        shootBatch: 61,
                    })
                ).ok,
            ).toBe(false);
        });
    });

    describe('changed views', () => {
        it('show-next lists this week’s and next week’s open posts after the deadlines and counts today’s videos', async () => {
            const next = await app.data('show-next', {});
            expect(next.videosToday).toBe(1);
            const listed = (items: typeof next.thisWeek): string[] =>
                items.map((item) => (item.kind === 'post' ? `${item.post.day} post` : `${item.deadline} ${item.kind}`));
            expect(listed(next.thisWeek)).toEqual(['2027-07-01 post', '2027-07-02 step', '2027-07-02 step', '2027-07-02 step']);
            expect(listed(next.nextWeek).filter((entry) => entry.endsWith('post'))).toEqual([
                '2027-07-03 post',
                '2027-07-05 post',
                '2027-07-07 post',
            ]);
            expect(listed(next.nextWeek)).toEqual([...listed(next.nextWeek)].sort());
            const cover = next.nextWeek.find((item) => item.kind === 'step' && item.templateKey === 'cover_reveal');
            expect(cover?.kind === 'step' ? cover.video : null).toEqual({
                kind: 'cover_reveal',
                song: { id: lsfu, title: 'Life’s So Fucked Up' },
                clips: [],
                stockLeft: null,
                clipNote: null,
            });
            expect(next.overdue.some((item) => item.kind === 'post')).toBe(false);
            await app.data('set-post-status', { key: 'r:2027-07-01', status: 'done' });
            expect((await app.data('show-next', {})).videosToday).toBe(0);
        });

        it('show-song gives the promotion state and the next posts', async () => {
            const song = await studio.song(dm);
            expect(song.promotion).toMatchObject({ state: 'active', since: '2027-07-01', phase: 'pre' });
            expect(song.posts.map((candidate) => candidate.day)).toEqual(['2027-07-01', '2027-07-03', '2027-07-05']);
            expect((await studio.song(lsfu)).promotion).toMatchObject({
                state: 'waiting',
                joinsOn: '2027-07-09',
                joinsWith: { id: single },
            });
        });

        it('show-release names the video of each posting step, or why it has none', async () => {
            const release = await studio.release(single);
            expect(release.plan.steps.find((step) => step.templateKey === 'snippet_posted')?.video).toEqual({
                kind: 'teaser_snippet',
                song: { id: lsfu, title: 'Life’s So Fucked Up' },
                inReleaseWeekOf: null,
                clips: [],
                stockLeft: null,
                clipNote: null,
            });
            expect(release.plan.steps.find((step) => step.templateKey === 'mix_approved')?.video).toBeNull();
            const empty = await studio.createRelease('Empty', 'single', '2027-10-01');
            const steps = (await studio.release(empty)).plan.steps;
            expect(steps.find((step) => step.templateKey === 'cover_reveal')).toMatchObject({ video: null, videoMissing: 'no_tracks' });
        });

        it('deleting a song deletes its marks and its post records (S6)', async () => {
            await app.data('set-post-status', { key: 'r:2027-07-01', status: 'done' });
            await app.data('delete-song', { id: dm });
            expect(app.kernel.database.all('SELECT * FROM promotion_marks')).toEqual([]);
            expect(app.kernel.database.all('SELECT * FROM posts')).toEqual([]);
        });
    });
});
