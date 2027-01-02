import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PostView, PublishingView } from '../../../../src/contract/views';
import { PERFORMANCE_SERIES_ID } from '../../../../src/main/Publishing/Infrastructure/Persistence/Sqlite/SeriesSeed';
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

const nextKeys = (view: PublishingView): string[] => view.nextShoots.flatMap((shoot) => shoot.keys);

describe('Publishing use cases', () => {
    let app: TestKernel;
    let studio: Studio;
    let dm: string;
    let lsfu: string;
    let single: string;
    let keys: Record<string, string>;
    const k = (day: string): string => keys[day] ?? `missing:${day}`;

    beforeEach(async () => {
        app = TestKernel.boot({ now: '2027-07-01T09:00:00+02:00' });
        studio = new Studio(app);
        dm = await studio.createSong('Darkest Memories');
        lsfu = await studio.createSong('Life’s So Fucked Up');
        single = await studio.createRelease('Life’s So Fucked Up', 'single', '2027-07-30');
        await studio.addTrack(single, lsfu);
        await app.data('start-promotion', { songId: dm, on: '2027-07-01' });
        keys = Object.fromEntries(
            (await app.data('show-publishing', {})).posts.filter((one) => one.origin === 'rhythm').map((one) => [one.day, one.key]),
        );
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
            const today = post(view, k('2027-07-01'));
            expect([today.origin, today.song?.title, today.kind, today.status, today.deletable]).toEqual([
                'rhythm',
                'Darkest Memories',
                'performance',
                'todo',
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
            expect(view.songs[0]?.nextPost?.key).toBe(k('2027-07-01'));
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
            const refilled = await app.data('show-publishing', {});
            expect(
                refilled.posts
                    .filter((candidate) => candidate.origin === 'rhythm' && candidate.day >= '2027-07-12')
                    .every((candidate) => candidate.song?.id === lsfu),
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
        it('changes a filled post in place: the row keeps its key, day, song and kind and stops being blank', async () => {
            const key = k('2027-07-01');
            const before = app.kernel.database.get<Record<string, unknown>>(
                'SELECT slot, day, song_id, kind, status, series_id, blank FROM posts WHERE slot = :key',
                { key },
            );
            expect(before).toEqual({
                slot: key,
                day: '2027-07-01',
                song_id: dm,
                kind: 'performance',
                status: 'todo',
                series_id: PERFORMANCE_SERIES_ID,
                blank: 1,
            });
            const done = await app.data('set-post-status', { key, status: 'done' });
            expect(post(done, key)).toMatchObject({ status: 'done', song: { id: dm }, kind: 'performance' });
            expect(
                app.kernel.database.get('SELECT slot, day, song_id, kind, status, series_id, blank FROM posts WHERE slot = :key', { key }),
            ).toEqual({
                ...before,
                status: 'done',
                blank: 0,
            });
            const reopened = await app.data('set-post-status', { key, status: 'todo' });
            expect(post(reopened, key)).toMatchObject({ status: 'todo', completedAt: null });
        });

        it('keeps one row per rhythm day, whatever the status goes through', async () => {
            await app.data('set-post-status', { key: k('2027-07-03'), status: 'todo' });
            const rows = app.kernel.database.all<{ n: number }>("SELECT count(*) AS n FROM posts WHERE slot LIKE 'r:%' GROUP BY day");
            expect(rows.every((row) => row.n === 1)).toBe(true);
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
            const shoot = before.nextShoots[0];
            const keys = shoot?.keys ?? [];
            expect([keys.length, keys[0], shoot?.day]).toEqual([20, k('2027-07-01'), '2027-07-01']);
            expect(shoot?.videos.reduce((sum, video) => sum + video.count, 0)).toBe(20);
            const shot = await app.data('set-video-progress', { keys, progress: 'shot' });
            expect(post(shot, k('2027-07-01'))).toMatchObject({ progress: 'shot', song: { id: dm }, kind: 'performance' });
            expect(nextKeys(shot).some((key) => keys.includes(key))).toBe(false);
            expect(
                app.kernel.database.all('SELECT count(DISTINCT shot_at) AS at, count(*) AS n FROM posts WHERE shot_at IS NOT NULL'),
            ).toEqual([{ at: 1, n: 20 }]);
            const cut = await app.data('set-video-progress', { keys: [k('2027-07-01')], progress: 'cut' });
            expect(post(cut, k('2027-07-01')).progress).toBe('cut');
            const back = await app.data('set-video-progress', { keys, progress: 'unshot' });
            expect(post(back, k('2027-07-01')).progress).toBe('unshot');
            expect(back.nextShoots[0]?.keys).toEqual(keys);
        });

        it('previews a shoot from a past day with the videos posted since, marks it on that day, and Undo removes it', async () => {
            const preview = await app.data('preview-shoot', { day: '2027-07-01', seriesId: PERFORMANCE_SERIES_ID });
            expect([preview.day, preview.size, preview.videos[0]?.key]).toEqual(['2027-07-01', 20, k('2027-07-01')]);
            await app.data('set-post-status', { key: k('2027-07-01'), status: 'done' });
            const again = await app.data('preview-shoot', { day: '2027-07-01', seriesId: PERFORMANCE_SERIES_ID });
            expect(again.videos[0]).toMatchObject({ key: k('2027-07-01'), status: 'done', progress: 'unshot' });
            const keys = again.videos.slice(0, 4).map((video) => video.key);
            const marked = await app.data('mark-shoot', { day: '2027-06-28', keys });
            expect(post(marked, k('2027-07-01'))).toMatchObject({ status: 'done', progress: 'shot' });
            expect(nextKeys(marked).some((key) => keys.includes(key))).toBe(false);
            expect(app.kernel.database.all('SELECT day FROM shoots')).toEqual([{ day: '2027-06-28' }]);
            expect(app.kernel.database.get('SELECT count(*) AS n FROM posts WHERE shoot_id IS NOT NULL')).toEqual({ n: 4 });
            expect(
                (await app.data('preview-shoot', { day: '2027-07-01', seriesId: PERFORMANCE_SERIES_ID })).videos.some((video) =>
                    keys.includes(video.key),
                ),
            ).toBe(false);
            const back = await app.data('set-video-progress', { keys, progress: 'unshot' });
            expect(post(back, k('2027-07-01'))).toMatchObject({ status: 'done', progress: 'unshot' });
            expect(app.kernel.database.all('SELECT day FROM shoots')).toEqual([]);
        });

        it('puts a shot video back in the next shoot when its song changes, and Undo shoots it again (V14)', async () => {
            const marked = await app.data('mark-shoot', { day: '2027-07-01', keys: [k('2027-07-01'), k('2027-07-03')] });
            const before = post(marked, k('2027-07-01'));
            const other = before.song?.id === dm ? lsfu : dm;
            const edited = await app.data('edit-post', { key: before.key, songId: other, kind: null, title: null, notes: null });
            expect(post(edited, before.key)).toMatchObject({ song: { id: other }, progress: 'unshot' });
            expect(nextKeys(edited)).toContain(before.key);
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
            expect(nextKeys(undone)).not.toContain(before.key);
        });

        it('keeps one next shoot per series, each with its own number, and refuses to mix them', async () => {
            const hourSeries = (
                await app.data('create-series', {
                    name: '1 Hour / 1 Song',
                    premise: null,
                    rules: null,
                    videos: [{ day: 1, kind: null }],
                    videosPerShoot: 1,
                    everyDays: 7,
                    firstOn: '2027-07-06',
                    state: 'active',
                })
            ).series.find((series) => series.name === '1 Hour / 1 Song');
            const id = hourSeries?.id ?? '';
            const before = await app.data('show-publishing', {});
            const byName = (view: typeof before): unknown =>
                Object.fromEntries(view.nextShoots.map((shoot) => [shoot.series?.name ?? '', shoot.keys.length]));
            expect(byName(before)).toMatchObject({ Performance: 20, '1 Hour / 1 Song': 1 });
            const days = before.nextShoots.map((shoot) => shoot.day);
            expect(days).toEqual([...days].sort());
            const edited = await app.data('edit-series', {
                seriesId: id,
                name: '1 Hour / 1 Song',
                premise: null,
                rules: null,
                videos: [{ day: 1, kind: null }],
                videosPerShoot: 2,
            });
            expect(edited.series.find((series) => series.id === id)?.videosPerShoot).toBe(2);
            const view = await app.data('show-publishing', {});
            expect(byName(view)).toMatchObject({ Performance: 20, '1 Hour / 1 Song': 2 });
            const hourKey = view.nextShoots.find((shoot) => shoot.series?.id === id)?.keys[0] ?? '';
            const rows = app.kernel.database.all('SELECT * FROM posts ORDER BY id');
            expect(await app.invoke('mark-shoot', { day: '2027-07-01', keys: [k('2027-07-01'), hourKey] })).toEqual(
                failure('shoot.mixed_series'),
            );
            expect(app.kernel.database.all('SELECT * FROM shoots')).toEqual([]);
            expect(app.kernel.database.all('SELECT * FROM posts ORDER BY id')).toEqual(rows);
            await app.data('mark-shoot', { day: '2027-07-01', keys: [hourKey] });
            expect(app.kernel.database.all('SELECT series_id FROM shoots')).toEqual([{ series_id: id }]);
        });

        it('refuses a shoot ahead of today, more than a year back, or with no video', async () => {
            expect(await app.invoke('mark-shoot', { day: '2027-07-02', keys: [k('2027-07-03')] })).toEqual(
                failure('shoot.day_out_of_range'),
            );
            expect(await app.invoke('mark-shoot', { day: '2026-06-30', keys: [k('2027-07-03')] })).toEqual(
                failure('shoot.day_out_of_range'),
            );
            expect(await app.invoke('mark-shoot', { day: '2027-07-01', keys: [] })).toEqual(failure('shoot.empty'));
            expect(app.kernel.database.all('SELECT * FROM shoots')).toEqual([]);
        });

        it('shoots, cuts, edits and moves a posting step’s video like any video, its step keeping status, title and day', async () => {
            const step = (await studio.planStep(single, 'cover_reveal')).id;
            const key = `s:${step}`;
            expect(nextKeys(await app.data('show-publishing', {}))).toContain(key);
            const shot = await app.data('mark-shoot', { day: '2027-07-01', keys: [key] });
            expect(post(shot, key)).toMatchObject({ origin: 'step', progress: 'shot', deletable: false });
            expect(nextKeys(shot)).not.toContain(key);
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
        });

        it('keeps a step’s video shot, cut and in its shoot when it gets its first song, and on Undo (V14)', async () => {
            const step = (await studio.planStep(single, 'cover_reveal')).id;
            const key = `s:${step}`;
            const text = { key, kind: 'cover_reveal' as const, title: 'Sleeve reveal', notes: null };
            const row = (): unknown => app.kernel.database.get("SELECT shot_at, cut_at, shoot_id FROM posts WHERE slot LIKE 's:%'");
            await app.data('edit-post', { ...text, songId: null });
            await app.data('mark-shoot', { day: '2027-07-01', keys: [key] });
            const cut = post(await app.data('set-video-progress', { keys: [key], progress: 'cut' }), key);
            const before = row();
            expect(before).toMatchObject({
                shot_at: expect.any(String) as unknown,
                cut_at: expect.any(String) as unknown,
                shoot_id: expect.any(String) as unknown,
            });
            const named = await app.data('edit-post', { ...text, songId: lsfu });
            expect(post(named, key).song?.id).toBe(lsfu);
            expect(row()).toEqual(before);
            const { day, status, series } = cut;
            const undone = await app.data('edit-post', {
                ...text,
                songId: null,
                day,
                status,
                progress: 'cut',
                seriesId: series?.id ?? null,
            });
            expect(post(undone, key).song).toBeNull();
            expect(row()).toEqual(before);
        });

        it('refuses a post the plan does not generate', async () => {
            expect(await app.invoke('set-video-progress', { keys: ['r:2027-07-02'], progress: 'shot' })).toEqual(
                failure('shared.not_found.post', { id: 'r:2027-07-02' }),
            );
        });
    });

    describe('edit-post, move-post, swap-posts (V8)', () => {
        const dayOf = async (key: string): Promise<string | undefined> =>
            (await app.data('show-publishing', {})).posts.find((candidate) => candidate.key === key)?.day;

        it('edits a filled post into a record', async () => {
            const edited = await app.data('edit-post', {
                key: k('2027-07-03'),
                songId: lsfu,
                kind: 'milestone',
                title: '  Promo Card ',
                notes: 'Thank everyone',
            });
            expect(post(edited, k('2027-07-03'))).toMatchObject({
                song: { id: lsfu },
                kind: 'milestone',
                title: 'Promo Card',
                notes: 'Thank everyone',
                deletable: false,
            });
            expect(
                await app.invoke('edit-post', {
                    key: k('2027-07-03'),
                    songId: null,
                    kind: 'blooper',
                    title: null,
                    notes: null,
                    seriesId: null,
                }),
            ).toEqual(failure('post.empty'));
            expect(app.kernel.database.get('SELECT blank FROM posts WHERE slot = :key', { key: k('2027-07-03') })).toEqual({ blank: 0 });
        });

        it('moves a video to a free day: the videos behind it slide back and Undo puts every day back', async () => {
            const first = k('2027-07-03');
            const second = k('2027-07-05');
            const moved = await app.data('move-post', { key: first, day: '2027-07-04' });
            expect(post(moved, first)).toMatchObject({ day: '2027-07-04', status: 'todo' });
            expect(moved.days[0]).toMatchObject({ key: first, day: '2027-07-03' });
            expect(moved.days.slice(1)[0]).toMatchObject({ key: second, day: '2027-07-05' });
            expect(await dayOf(second)).toBe('2027-07-03');
            const days = (await app.data('show-publishing', {})).posts.filter((one) => one.origin === 'rhythm').map((one) => one.day);
            expect(new Set(days).size).toBe(days.length);
            await app.data('restore-post-days', { days: moved.days, remove: null, series: moved.series });
            expect([await dayOf(first), await dayOf(second)]).toEqual(['2027-07-03', '2027-07-05']);
        });

        it('moves a video onto a day already taken: the videos in between shift one slot, nothing is lost', async () => {
            const first = k('2027-07-03');
            const moved = await app.data('move-post', { key: first, day: '2027-07-07' });
            expect(await dayOf(first)).toBe('2027-07-07');
            expect(await dayOf(k('2027-07-05'))).toBe('2027-07-03');
            expect(await dayOf(k('2027-07-07'))).toBe('2027-07-05');
            await app.data('restore-post-days', { days: moved.days, remove: null, series: moved.series });
            expect([await dayOf(first), await dayOf(k('2027-07-05')), await dayOf(k('2027-07-07'))]).toEqual([
                '2027-07-03',
                '2027-07-05',
                '2027-07-07',
            ]);
        });

        it('never moves a done video when another one is moved over its day, and refuses a day out of range', async () => {
            await app.data('set-post-status', { key: k('2027-07-05'), status: 'done' });
            await app.data('move-post', { key: k('2027-07-03'), day: '2027-07-07' });
            expect(await dayOf(k('2027-07-05'))).toBe('2027-07-05');
            expect(await app.invoke('move-post', { key: k('2027-07-03'), day: '2028-07-02' })).toEqual(failure('post.day_out_of_range'));
        });

        it('edits with a day and a status in one command', async () => {
            const edited = await app.data('edit-post', {
                key: k('2027-07-03'),
                songId: dm,
                kind: 'gear_setup',
                title: null,
                notes: null,
                day: '2027-07-04',
                status: 'in_progress',
            });
            expect(post(edited, k('2027-07-03'))).toMatchObject({ day: '2027-07-04', status: 'in_progress' });
        });

        it('swaps the days of two videos, each keeping its song and progress, and swaps them back', async () => {
            await app.data('set-video-progress', { keys: [k('2027-07-05')], progress: 'cut' });
            const step = (await studio.planStep(single, 'cover_reveal')).id;
            const swapped = await app.data('swap-posts', { first: k('2027-07-03'), second: k('2027-07-05') });
            const third = post(swapped, k('2027-07-03'));
            const fifth = post(swapped, k('2027-07-05'));
            expect([third.day, fifth.day, fifth.progress]).toEqual(['2027-07-05', '2027-07-03', 'cut']);
            const withStep = await app.data('swap-posts', { first: `s:${step}`, second: k('2027-07-05') });
            expect(post(withStep, `s:${step}`).day).toBe('2027-07-03');
            expect(post(withStep, k('2027-07-05')).day).toBe('2027-07-09');
            expect(await studio.planStep(single, 'cover_reveal')).toMatchObject({ deadline: '2027-07-03', moved: true });
            await app.data('swap-posts', { first: `s:${step}`, second: k('2027-07-05') });
            const back = await app.data('swap-posts', { first: k('2027-07-03'), second: k('2027-07-05') });
            expect(post(back, k('2027-07-03'))).toMatchObject({ day: '2027-07-03' });
            expect(post(back, k('2027-07-05'))).toMatchObject({ day: '2027-07-05', progress: 'cut' });
            expect(await app.invoke('swap-posts', { first: k('2027-07-03'), second: 'r:2027-07-02' })).toEqual(
                failure('shared.not_found.post', { id: 'r:2027-07-02' }),
            );
        });

        it('saving a done release-week post with its own day leaves it where it was', async () => {
            const key = `w:${single}:-1:0`;
            await app.data('set-post-status', { key, status: 'done' });
            await app.data('reschedule-release', { id: single, releaseOn: '2027-08-06', shiftSingles: false });
            const before = await app.data('show-publishing', {});
            const kept = post(before, key);
            expect([kept.day, kept.status]).toEqual(['2027-07-29', 'done']);
            const saved = await app.data('edit-post', {
                key,
                songId: kept.song?.id ?? null,
                kind: kept.kind,
                title: kept.title,
                notes: kept.notes,
                day: '2027-07-29',
                status: 'done',
            });
            expect(post(saved, key)).toMatchObject({ day: '2027-07-29', status: 'done' });
            expect(saved.posts.filter((candidate) => candidate.day === '2027-07-29').map((candidate) => candidate.key)).toContain(key);
        });
    });

    describe('add-post and delete-post', () => {
        const rhythmDays = async (): Promise<string[]> =>
            (await app.data('show-publishing', {})).posts.filter((one) => one.origin === 'rhythm').map((one) => one.day);

        it('adds a post with a title, deletes it, and refuses to delete a filled post', async () => {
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
            expect(await app.invoke('delete-post', { key: k('2027-07-03') })).toEqual(failure('post.generated_not_deletable'));
            expect(await app.invoke('add-post', { day: '2027-07-02', songId: null, kind: 'milestone', title: null, notes: null })).toEqual(
                failure('post.empty'),
            );
        });

        it('adds a video over a blank rhythm video: it takes the day and nothing else moves', async () => {
            const before = await rhythmDays();
            await app.data('add-post', { day: '2027-07-03', songId: null, kind: 'milestone', title: 'Card', notes: null });
            const during = await rhythmDays();
            expect([during.includes('2027-07-03'), during.includes('2027-07-05')]).toEqual([false, true]);
            expect(during.length).toBeLessThanOrEqual(before.length);
        });

        it('adds a video on a day Louis already works on: the videos from that day shift, and Undo puts each back', async () => {
            await app.data('set-post-status', { key: k('2027-07-03'), status: 'in_progress' });
            const before = await app.data('show-publishing', {});
            const daysBefore = Object.fromEntries(before.posts.map((one) => [one.key, one.day]));
            const added = await app.data('add-post', { day: '2027-07-03', songId: null, kind: 'milestone', title: 'Card', notes: null });
            expect(added.key).not.toBeNull();
            const during = await app.data('show-publishing', {});
            expect(post(during, k('2027-07-03')).day).toBe('2027-07-05');
            expect(post(during, k('2027-07-05')).day).toBe('2027-07-07');
            await app.data('restore-post-days', {
                days: added.days,
                remove: { key: added.key ?? '', left: added.left ?? { day: '', status: 'todo' } },
                series: null,
            });
            const after = await app.data('show-publishing', {});
            const kept = after.posts.filter((one) => one.key in daysBefore);
            expect(kept.length).toBeGreaterThanOrEqual(before.posts.length - 1);
            expect(kept.every((one) => daysBefore[one.key] === one.day)).toBe(true);
            const rhythm = (view: PublishingView): string[] => view.posts.filter((one) => one.origin === 'rhythm').map((one) => one.day);
            expect(rhythm(after)).toEqual(rhythm(before));
            expect(after.posts.some((one) => one.origin === 'added')).toBe(false);
        });

        it('deletes an added video: the videos behind it slide back, and Undo adds it again with the days', async () => {
            const added = await app.data('add-post', { day: '2027-07-03', songId: null, kind: 'milestone', title: 'Card', notes: null });
            const view = await app.data('show-publishing', {});
            const days = Object.fromEntries(view.posts.map((one) => [one.key, one.day]));
            const deleted = await app.data('delete-post', { key: added.key });
            expect(deleted.days.length).toBeGreaterThan(0);
            const back = await app.data('add-post', {
                day: '2027-07-03',
                songId: null,
                kind: 'milestone',
                title: 'Card',
                notes: null,
                days: deleted.days,
            });
            const again = await app.data('show-publishing', {});
            expect(Object.fromEntries(again.posts.filter((one) => one.key in days).map((one) => [one.key, one.day]))).toEqual(
                Object.fromEntries(Object.entries(days).filter(([key]) => key !== added.key)),
            );
            expect(back.days).toEqual([]);
        });

        it('deletes an added post whose day is past', async () => {
            const added = await app.data('add-post', {
                day: '2027-07-01',
                songId: null,
                kind: 'milestone',
                title: 'Card',
                notes: null,
                status: 'done',
            });
            const deleted = await app.data('delete-post', { key: added.key });
            expect(deleted.posts.some((candidate) => candidate.key === added.key)).toBe(false);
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
            expect(view.nextShoots.map((shoot) => [shoot.series?.name ?? null, shoot.keys.length])).toContainEqual(['Performance', 20]);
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
            expect(view.missed.map((candidate) => candidate.key)).toEqual([
                k('2027-07-01'),
                k('2027-07-03'),
                k('2027-07-05'),
                k('2027-07-07'),
            ]);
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
            await app.data('set-post-status', { key: k('2027-07-01'), status: 'done' });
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
            await app.data('set-post-status', { key: k('2027-07-01'), status: 'done' });
            await app.data('delete-song', { id: dm });
            expect(app.kernel.database.all('SELECT * FROM promotion_marks')).toEqual([]);
            expect(app.kernel.database.all('SELECT * FROM posts WHERE blank = 0')).toEqual([]);
        });
    });
});
