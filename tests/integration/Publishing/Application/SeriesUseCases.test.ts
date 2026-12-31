import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SeriesVideoRequest } from '../../../../src/contract/channels';
import type { TaskFeed, TaskFeedItem } from '../../../../src/contract/taskFeed';
import type { PostView, PublishingView, SeriesListView, SeriesView } from '../../../../src/contract/views';
import { PERFORMANCE_SERIES_ID } from '../../../../src/main/Publishing/Infrastructure/Persistence/Sqlite/SeriesSeed';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';
import { writeMp4 } from '../../../support/VideoFixtures';

const failure = (type: string, params: Record<string, unknown> = {}) => ({ ok: false, error: { type, params, violations: [] } });

const FIELDS = {
    name: '1 Hour / 1 Inspiration',
    premise: 'One hour, one idea.',
    rules: null,
    videos: [{ day: 1, kind: null }],
    videosPerShoot: 1,
};

const HOUR = {
    ...FIELDS,
    everyDays: 7,
    firstOn: '2027-07-06',
    state: 'pilot',
};

const named = (view: SeriesListView, name: string): SeriesView => {
    const found = view.series.find((series) => series.name === name);
    if (found === undefined) {
        throw new Error(`No series ${name}`);
    }
    return found;
};

const post = (view: PublishingView, key: string): PostView | undefined =>
    [...view.missed, ...view.posts].find((candidate) => candidate.key === key);

describe('Series use cases (Y1–Y12)', () => {
    let app: TestKernel;
    let dm: string;
    let hour: string;

    const episodeKey = (day: string): string => `e:${hour}:${day}`;

    const rhythm = async (day?: string): Promise<PostView> => {
        const found = (await app.data('show-publishing', {})).posts.find(
            (candidate) => candidate.origin === 'rhythm' && (day === undefined || candidate.day === day),
        );
        if (found === undefined) {
            throw new Error(`No rhythm post ${day ?? ''}`);
        }
        return found;
    };

    beforeEach(async () => {
        app = TestKernel.boot({ now: '2027-07-01T09:00:00+02:00' });
        dm = await new Studio(app).createSong('Darkest Memories');
        await app.data('start-promotion', { songId: dm, on: '2027-07-01' });
        hour = named(await app.data('create-series', HOUR), HOUR.name).id;
    });

    afterEach(() => {
        app.close();
    });

    it('show-series lists Performance fed by the rhythm, then the new series with its cadence and pilot', async () => {
        const view = await app.data('show-series', {});
        expect([view.today, view.rhythmEveryDays, view.rhythmSeries]).toEqual([
            '2027-07-01',
            2,
            { id: PERFORMANCE_SERIES_ID, name: 'Performance' },
        ]);
        expect(named(view, 'Performance')).toMatchObject({
            feedsRhythm: true,
            state: 'active',
            videos: [{ day: 1, kind: 'performance' }],
            firstOn: null,
            deletable: false,
            pilot: null,
        });
        expect(named(view, HOUR.name)).toMatchObject({
            feedsRhythm: false,
            state: 'pilot',
            everyDays: 7,
            firstOn: '2027-07-06',
            next: { key: episodeKey('2027-07-06'), day: '2027-07-06', number: 1, progress: 'unshot' },
            published: 0,
            readyAhead: 0,
            pilot: { made: 0, decisionDue: false, keepOn: '2027-07-06' },
            deletable: true,
        });
    });

    it('create-series refuses a taken name, ignoring case, and a first day out of range', async () => {
        expect(await app.invoke('create-series', { ...HOUR, name: ' 1 hour / 1 INSPIRATION ' })).toEqual(failure('series.name_taken'));
        expect(await app.invoke('create-series', { ...HOUR, name: 'Gear', firstOn: '2027-06-30' })).toEqual(
            failure('series.day_out_of_range'),
        );
        expect(await app.invoke('create-series', { ...HOUR, name: 'Gear', everyDays: 29 })).toMatchObject({ ok: false });
        await app.data('create-series', { ...HOUR, name: 'Été acoustique' });
        expect(await app.invoke('create-series', { ...HOUR, name: 'ÉTÉ ACOUSTIQUE' })).toEqual(failure('series.name_taken'));
        const withoutDay = { ...FIELDS, everyDays: 7, state: 'pilot' };
        expect(named(await app.data('create-series', { ...withoutDay, name: 'Old', state: 'paused' }), 'Old')).toMatchObject({
            state: 'paused',
            everyDays: 7,
            firstOn: null,
        });
        expect(await app.invoke('create-series', { ...withoutDay, name: 'Gear' })).toEqual(failure('series.no_cadence'));
    });

    it('Y5 Y6 a pilot plans three episodes in place of rhythm posts, then waits for a decision on What’s next', async () => {
        const view = await app.data('show-publishing', {});
        const episodes = view.posts.filter((candidate) => candidate.origin === 'episode');
        expect(episodes.map((episode) => [episode.day, episode.series?.number, episode.song])).toEqual([
            ['2027-07-06', 1, null],
            ['2027-07-13', 2, null],
            ['2027-07-20', 3, null],
        ]);
        const rhythmDays = view.posts.filter((candidate) => candidate.origin === 'rhythm').map((candidate) => candidate.day);
        expect(rhythmDays.filter((day) => episodes.some((episode) => episode.day === day))).toEqual([]);
        expect((await rhythm('2027-07-05')).series).toMatchObject({ id: PERFORMANCE_SERIES_ID, name: 'Performance' });
        app.clock.set('2027-07-20T09:00:00+02:00');
        expect((await app.data('show-next', {})).pilotsDue).toEqual([]);
        for (const day of ['2027-07-06', '2027-07-13']) {
            await app.data('set-post-status', { key: episodeKey(day), status: 'done' });
        }
        expect((await app.data('show-next', {})).pilotsDue).toEqual([]);
        await app.data('set-post-status', { key: episodeKey('2027-07-20'), status: 'done' });
        expect((await app.data('show-next', {})).pilotsDue).toEqual([{ id: hour, name: HOUR.name }]);
    });

    it('edit-series renames and changes the cadence: the planned episodes follow the new first day and every N', async () => {
        const view = await app.data('edit-series', { seriesId: hour, ...FIELDS, name: 'One Hour', everyDays: 3, firstOn: '2027-07-10' });
        expect(named(view, 'One Hour')).toMatchObject({ everyDays: 3, firstOn: '2027-07-10' });
        const days = (await app.data('show-series-episodes', { seriesId: hour })).upcoming.map((episode) => episode.day);
        expect(days).toEqual(['2027-07-10', '2027-07-13', '2027-07-16']);
        expect(await app.invoke('edit-series', { seriesId: hour, ...FIELDS, name: 'performance' })).toEqual(failure('series.name_taken'));
    });

    it('set-series-state pauses from today and an Undo with the same cadence brings every episode back', async () => {
        const before = await app.data('show-series-episodes', { seriesId: hour });
        const paused = await app.data('set-series-state', { seriesId: hour, state: 'paused' });
        expect(named(paused, HOUR.name)).toMatchObject({ state: 'paused', firstOn: null });
        expect(named(await app.data('show-series', {}), HOUR.name)).toMatchObject({ next: null });
        expect(await app.invoke('set-series-state', { seriesId: hour, state: 'pilot' })).toEqual(failure('series.no_cadence'));
        await app.data('set-series-state', { seriesId: hour, state: 'pilot', firstOn: '2027-07-06', everyDays: 7 });
        expect(await app.data('show-series-episodes', { seriesId: hour })).toEqual(before);
        expect(await app.invoke('set-series-state', { seriesId: PERFORMANCE_SERIES_ID, state: 'paused' })).toEqual(
            failure('series.feeds_rhythm'),
        );
    });

    it('delete-series is refused while Louis worked on a post or picked a clip of the series, or the rhythm feeds it', async () => {
        await app.data('set-post-status', { key: episodeKey('2027-07-06'), status: 'done' });
        expect(await app.invoke('delete-series', { seriesId: hour })).toEqual(failure('series.has_episodes'));
        expect(await app.invoke('delete-series', { seriesId: PERFORMANCE_SERIES_ID })).toEqual(failure('series.feeds_rhythm'));
        const gear = named(await app.data('create-series', { ...HOUR, name: 'Gear' }), 'Gear').id;
        const take = writeMp4(app.dir.join('Shoot', 'gear_take1.mov'));
        const linked = await app.data('link-files', { target: { type: 'song', id: dm }, paths: [take], kind: null });
        const linkId = linked.linked[0]?.id ?? '';
        await app.data('pick-clip', { linkId, postKey: `e:${gear}:2027-07-06` });
        expect(await app.invoke('delete-series', { seriesId: gear })).toEqual(failure('series.has_episodes'));
    });

    it('Y3 delete-series is refused while a stored shoot names the series, without a database error', async () => {
        const spare = named(await app.data('create-series', { ...HOUR, name: 'Spare', videosPerShoot: 3 }), 'Spare');
        expect([spare.videosPerShoot, spare.deletable]).toEqual([3, true]);
        const folder = app.dir.join('Rushes');
        writeMp4(app.dir.join('Rushes', 'spare_take1.mov'));
        await app.data('import-clips', {
            target: { type: 'day', id: '2027-07-01', seriesId: spare.id },
            folder,
            linkFolder: false,
            files: [{ path: 'spare_take1.mov', songId: null, kind: null }],
        });
        expect(named(await app.data('show-series', {}), 'Spare').deletable).toBe(false);
        expect(await app.invoke('delete-series', { seriesId: spare.id })).toEqual(failure('series.has_episodes'));
    });

    it('delete-series removes a series whose planned episodes are all still blank, with those episodes', async () => {
        const spare = named(await app.data('create-series', { ...HOUR, name: 'Spare' }), 'Spare').id;
        expect(app.kernel.database.get('SELECT count(*) AS n FROM posts WHERE series_id = :id', { id: spare })).toEqual({ n: 3 });
        const view = await app.data('delete-series', { seriesId: spare });
        expect(view.series.map((series) => series.name)).toEqual(['Performance', HOUR.name]);
        expect(app.kernel.database.get('SELECT count(*) AS n FROM posts WHERE series_id = :id', { id: spare })).toEqual({ n: 0 });
    });

    it('choose-rhythm-series feeds another series from today, and choosing the earlier one back restores both exactly', async () => {
        await app.data('set-series-state', { seriesId: hour, state: 'active' });
        const rows = (): unknown =>
            app.kernel.database.all('SELECT id, state, every_days, first_on, cadence_before FROM series ORDER BY id');
        const before = rows();
        const chosen = await app.data('choose-rhythm-series', { seriesId: hour });
        expect(chosen.rhythmSeries).toEqual({ id: hour, name: HOUR.name });
        expect(named(chosen, 'Performance').state).toBe('paused');
        expect(named(chosen, HOUR.name)).toMatchObject({ state: 'active', feedsRhythm: true });
        expect((await rhythm()).series?.id).toBe(hour);
        await app.data('choose-rhythm-series', { seriesId: PERFORMANCE_SERIES_ID });
        expect(rows()).toEqual(before);
        await app.data('set-series-state', { seriesId: hour, state: 'ended' });
        expect(await app.invoke('choose-rhythm-series', { seriesId: hour })).toEqual(failure('series.ended'));
        const none = await app.data('choose-rhythm-series', { seriesId: null });
        expect([none.rhythmSeries, (await rhythm()).series]).toEqual([null, null]);
    });

    it('Y12 counts the open episodes from today on that are shot or cut as ready ahead, never a past one', async () => {
        await app.data('set-video-progress', { keys: [episodeKey('2027-07-06'), episodeKey('2027-07-13')], progress: 'shot' });
        expect(named(await app.data('show-series', {}), HOUR.name).readyAhead).toBe(2);
        app.clock.set('2027-07-07T09:00:00+02:00');
        expect(named(await app.data('show-series', {}), HOUR.name)).toMatchObject({
            readyAhead: 1,
            next: { key: episodeKey('2027-07-13'), progress: 'shot' },
        });
    });

    it('show-series-episodes lists the upcoming episodes, then the past ones newest first', async () => {
        await app.data('set-post-status', { key: episodeKey('2027-07-13'), status: 'skipped' });
        app.clock.set('2027-07-14T09:00:00+02:00');
        const view = await app.data('show-series-episodes', { seriesId: hour });
        expect(view.upcoming.map((episode) => [episode.day, episode.series?.number])).toEqual([
            ['2027-07-20', 2],
            ['2027-07-27', 3],
        ]);
        expect(view.past.map((episode) => [episode.day, episode.series?.number, episode.status])).toEqual([
            ['2027-07-13', null, 'skipped'],
            ['2027-07-06', 1, 'todo'],
        ]);
        expect(await app.invoke('show-series-episodes', { seriesId: '01J9ZQ3W4X5Y6Z7A8B9C0D0099' })).toEqual(
            failure('shared.not_found.series', { id: '01J9ZQ3W4X5Y6Z7A8B9C0D0099' }),
        );
    });

    it('Y7 edit-post puts a post or an episode in a series or none', async () => {
        const key = (await rhythm('2027-07-03')).key;
        const base = { key, songId: dm, kind: null, title: null, notes: null };
        const assigned = await app.data('edit-post', { ...base, seriesId: hour });
        expect(post(assigned, key)?.series).toEqual({ id: hour, name: HOUR.name, number: 1, severalVideos: false });
        expect(post(assigned, episodeKey('2027-07-06'))?.series?.number).toBe(2);
        const none = await app.data('edit-post', { ...base, seriesId: null });
        expect(post(none, key)?.series).toBeNull();
        const moved = await app.data('edit-post', { ...base, key: episodeKey('2027-07-06'), seriesId: PERFORMANCE_SERIES_ID });
        expect(post(moved, episodeKey('2027-07-06'))?.series?.id).toBe(PERFORMANCE_SERIES_ID);
    });

    it('replace-post-series gives one episode to Performance: same day, song of the rotation, its kind and number', async () => {
        const key = episodeKey('2027-07-06');
        const view = await app.data('replace-post-series', { key, seriesId: PERFORMANCE_SERIES_ID });
        expect(post(view, key)).toMatchObject({
            day: '2027-07-06',
            song: { id: dm },
            kind: 'performance',
            title: null,
            notes: null,
            series: { id: PERFORMANCE_SERIES_ID, name: 'Performance' },
        });
        expect(post(view, key)?.series?.number).toBeGreaterThan(1);
        const after = await app.data('show-publishing', {});
        expect(after.posts.filter((candidate) => candidate.day === '2027-07-06').map((candidate) => candidate.key)).toEqual([key]);
        const mine = after.posts.filter((candidate) => candidate.series?.id === hour);
        expect(mine.map((episode) => [episode.day, episode.series?.number])).toEqual([
            ['2027-07-13', 1],
            ['2027-07-20', 2],
            ['2027-07-27', 3],
        ]);
        expect(named(await app.data('show-series', {}), HOUR.name)).toMatchObject({ pilot: { made: 0 }, deletable: false });
        expect(await app.invoke('delete-series', { seriesId: hour })).toEqual(failure('series.has_episodes'));
    });

    it('Y6 a replaced pilot episode is not counted, and the three done ones are still needed', async () => {
        await app.data('set-post-status', { key: episodeKey('2027-07-06'), status: 'done' });
        await app.data('replace-post-series', { key: episodeKey('2027-07-13'), seriesId: PERFORMANCE_SERIES_ID });
        await app.data('set-post-status', { key: episodeKey('2027-07-13'), status: 'done' });
        expect(named(await app.data('show-series', {}), HOUR.name).pilot).toMatchObject({ made: 1, decisionDue: false });
        const days = (await app.data('show-series-episodes', { seriesId: hour })).upcoming.map((episode) => episode.day);
        expect(days).toEqual(['2027-07-06', '2027-07-20', '2027-07-27']);
    });

    it('V8 moving a replaced video does not re-anchor the series it left', async () => {
        const key = episodeKey('2027-07-06');
        await app.data('replace-post-series', { key, seriesId: PERFORMANCE_SERIES_ID });
        const change = await app.data('move-post', { key, day: '2027-07-08' });
        expect(change.series).toBeNull();
        expect(named(await app.data('show-series', {}), HOUR.name).firstOn).toBe('2027-07-06');
    });

    it('Y5 a replaced video moved onto a slot day of the series it left takes that slot', async () => {
        const key = episodeKey('2027-07-06');
        await app.data('replace-post-series', { key, seriesId: PERFORMANCE_SERIES_ID });
        await app.data('move-post', { key, day: '2027-07-13' });
        const keys = (await app.data('show-series-episodes', { seriesId: hour })).upcoming.map((episode) => episode.key);
        expect(keys).toEqual(['2027-07-20', '2027-07-27', '2027-08-03'].map(episodeKey));
    });

    it('Y5 replacing an episode moved to another day leaves no new episode of its series on that day', async () => {
        const key = episodeKey('2027-07-06');
        await app.data('move-post', { key, day: '2027-07-08' });
        const days = async (): Promise<string[]> =>
            (await app.data('show-series-episodes', { seriesId: hour })).upcoming.map((episode) => episode.day);
        const before = await days();
        const view = await app.data('replace-post-series', { key, seriesId: PERFORMANCE_SERIES_ID });
        expect(view.posts.filter((candidate) => candidate.day === '2027-07-08').map((candidate) => candidate.key)).toEqual([key]);
        expect(await days()).toEqual(['2027-07-15', '2027-07-22', '2027-07-29']);
        await app.data('edit-post', { key, songId: null, kind: null, title: null, notes: null, seriesId: hour });
        expect(await days()).toEqual(before);
    });

    it('V14 a series change in edit-post reshoots an open posting step video, never a done one', async () => {
        const studio = new Studio(app);
        const single = await studio.createRelease('Mr Greedy', 'single', '2027-07-30');
        await studio.addTrack(single, dm);
        const stepId = (await studio.planStep(single, 'cover_reveal')).id;
        const key = `s:${stepId}`;
        const video = { key, songId: dm, kind: 'cover_reveal', title: null, notes: null } as const;
        const shoots = (): unknown => app.kernel.database.get('SELECT count(*) AS n FROM shoots');
        await app.data('mark-shoot', { day: '2027-07-01', keys: [key] });
        await app.data('set-step-status', { stepId, status: 'done' });
        const done = await app.data('edit-post', { ...video, seriesId: PERFORMANCE_SERIES_ID });
        expect(post(done, key)).toMatchObject({ status: 'done', progress: 'shot' });
        expect(shoots()).toEqual({ n: 1 });
        await app.data('set-step-status', { stepId, status: 'todo' });
        const open = await app.data('edit-post', { ...video, seriesId: hour });
        expect(post(open, key)).toMatchObject({ status: 'todo', progress: 'unshot' });
        expect(shoots()).toEqual({ n: 0 });
    });

    it('a replaced shot video is to shoot again, outside its shoot, and one edit-post undoes everything', async () => {
        const key = episodeKey('2027-07-06');
        await app.data('edit-post', { key, songId: null, kind: null, title: 'Ambient hour', notes: 'No drums.' });
        const before = post(await app.data('mark-shoot', { day: '2027-07-01', keys: [key] }), key);
        expect(before?.progress).toBe('shot');
        const replaced = await app.data('replace-post-series', { key, seriesId: PERFORMANCE_SERIES_ID, songId: null });
        expect(post(replaced, key)).toMatchObject({ song: null, title: null, notes: null, progress: 'unshot' });
        expect(app.kernel.database.get('SELECT count(*) AS n FROM shoots')).toEqual({ n: 0 });
        const undone = await app.data('edit-post', {
            key,
            songId: null,
            kind: null,
            title: 'Ambient hour',
            notes: 'No drums.',
            day: '2027-07-06',
            status: 'todo',
            progress: 'shot',
            seriesId: hour,
        });
        expect(post(undone, key)).toEqual(before);
    });

    it('replace-post-series refuses a closed video, the same or an ended series, and a picked clip', async () => {
        const key = episodeKey('2027-07-06');
        const refused = failure('post.series_not_replaceable');
        expect(await app.invoke('replace-post-series', { key, seriesId: hour })).toEqual(refused);
        const take = writeMp4(app.dir.join('Shoot', 'take1.mov'));
        const linked = await app.data('link-files', { target: { type: 'song', id: dm }, paths: [take], kind: null });
        await app.data('pick-clip', { linkId: linked.linked[0]?.id ?? '', postKey: key });
        expect(await app.invoke('replace-post-series', { key, seriesId: PERFORMANCE_SERIES_ID })).toEqual(refused);
        await app.data('set-post-status', { key: episodeKey('2027-07-13'), status: 'done' });
        expect(await app.invoke('replace-post-series', { key: episodeKey('2027-07-13'), seriesId: PERFORMANCE_SERIES_ID })).toEqual(
            refused,
        );
        await app.data('set-series-state', { seriesId: hour, state: 'ended' });
        expect(await app.invoke('replace-post-series', { key: (await rhythm()).key, seriesId: hour })).toEqual(failure('series.ended'));
    });

    it('replace-post-series takes the song V6 gives that day, after the videos before it', async () => {
        const other = await new Studio(app).createSong('Mr Greedy');
        await app.data('start-promotion', { songId: other, on: '2027-07-01' });
        const before = (await rhythm('2027-07-05')).song?.id;
        const view = await app.data('replace-post-series', { key: episodeKey('2027-07-06'), seriesId: PERFORMANCE_SERIES_ID });
        expect([dm, other]).toContain(before);
        expect(post(view, episodeKey('2027-07-06'))?.song?.id).toBe(before === dm ? other : dm);
    });

    it('T2 the tasks feed keeps the item of a replaced video, under its new series', async () => {
        const key = episodeKey('2027-07-06');
        const item = async (): Promise<TaskFeedItem | undefined> => {
            await app.kernel.handlers.publishTaskFeed.attempt();
            const path = app.dir.join('userData', 'super-productivity', 'tasks.json');
            const feed = JSON.parse(readFileSync(path, 'utf8')) as TaskFeed;
            return feed.open.find((candidate) => candidate.id.endsWith(key));
        };
        app.clock.set('2027-07-06T09:00:00+02:00');
        await app.data('configure-task-sharing', { enabled: true });
        const before = await item();
        expect(before?.block).toContain(HOUR.name);
        await app.data('replace-post-series', { key, seriesId: PERFORMANCE_SERIES_ID });
        const after = await item();
        expect(after?.id).toBe(before?.id);
        expect(after?.block).toContain('Performance, #');
    });

    it('Y7 add-post adds an episode by hand, a song-less one kept by its series', async () => {
        const added = await app.data('add-post', { day: '2027-07-08', songId: null, kind: null, title: null, notes: null, seriesId: hour });
        const episode = added.posts.find((candidate) => candidate.origin === 'added' && candidate.day === '2027-07-08');
        expect(episode?.series).toEqual({ id: hour, name: HOUR.name, number: 2, severalVideos: false });
        expect(
            await app.invoke('add-post', {
                day: '2027-07-08',
                songId: null,
                kind: null,
                title: 'Bonus',
                notes: null,
                seriesId: '01J9ZQ3W4X5Y6Z7A8B9C0D0099',
            }),
        ).toEqual(failure('shared.not_found.series', { id: '01J9ZQ3W4X5Y6Z7A8B9C0D0099' }));
    });

    it('slides shot rhythm videos off the days of a new weekly series, and again after an Undo', async () => {
        const shot = (await app.data('show-publishing', {})).posts
            .filter((candidate) => candidate.origin === 'rhythm' && candidate.day <= '2027-07-11')
            .map((candidate) => candidate.key);
        for (const key of shot) {
            await app.data('set-video-progress', { keys: [key], progress: 'shot' });
        }
        const created = await app.data('create-series', { ...HOUR, name: 'Weekly', firstOn: '2027-07-04', state: 'active' });
        const weekly = named(created, 'Weekly').id;

        const check = async (): Promise<void> => {
            const { posts } = await app.data('show-publishing', {});
            const episodes = posts.filter((candidate) => candidate.key.startsWith(`e:${weekly}:`));
            expect(episodes.map((episode) => episode.day)).toEqual([
                '2027-07-04',
                '2027-07-11',
                '2027-07-18',
                '2027-07-25',
                '2027-08-01',
                '2027-08-08',
                '2027-08-15',
                '2027-08-22',
            ]);
            for (const one of episodes) {
                expect(posts.filter((other) => other.day === one.day && other.origin === 'rhythm')).toEqual([]);
            }
            expect(shot.map((key) => posts.find((candidate) => candidate.key === key)?.progress)).toEqual(shot.map(() => 'shot'));
        };
        await check();

        const current = (await app.data('show-publishing', {})).posts.find((entry) => entry.key === shot[1])?.day ?? '';
        const left = { day: current, status: 'todo' as const };
        await app.data('restore-post-days', {
            days: [{ key: shot[1] ?? '', day: '2027-07-04', left, blankAsOf: null }],
            remove: null,
            series: null,
        });
        await check();
    });
    const shootRhythm = async (): Promise<void> => {
        for (const video of (await app.data('show-publishing', {})).posts) {
            if (video.origin === 'rhythm' && video.day <= '2027-07-31') {
                await app.data('set-video-progress', { keys: [video.key], progress: 'shot' });
            }
        }
    };

    const plannedDays = async (): Promise<string[]> =>
        (await app.data('show-publishing', {})).posts
            .filter((entry) => entry.origin !== 'rhythm' || entry.progress === 'shot')
            .map((entry) => `${entry.key} ${entry.day}`)
            .sort();

    it('Undo of a series edit pulls back the worked-on videos its new episodes slid (V2)', async () => {
        await shootRhythm();
        const before = await plannedDays();
        const fields = { seriesId: hour, ...FIELDS };
        const { days } = await app.data('edit-series', { ...fields, everyDays: 2, firstOn: '2027-07-03' });
        expect(await plannedDays()).not.toEqual(before);
        const slid = days.find((entry) => entry.key.startsWith('r:'))?.key ?? '';
        await app.data('set-post-status', { key: slid, status: 'done' });

        await app.data('edit-series', { ...fields, everyDays: 7, firstOn: '2027-07-06', days });
        expect(await plannedDays()).toEqual(before);
        expect(post(await app.data('show-publishing', {}), slid)?.status).toBe('done');
    });

    it.each([{ state: 'paused' as const }, { state: 'ended' as const }, { state: 'active' as const, firstOn: '2027-07-08', everyDays: 2 }])(
        'Undo of $state, with an episode off its slot day, leaves every video on its day (V2)',
        async (change) => {
            await app.data('add-post', { day: '2027-07-06', songId: null, kind: null, title: 'Bonus', notes: null });
            await shootRhythm();
            const before = await plannedDays();
            const { days } = await app.data('set-series-state', { seriesId: hour, ...change });

            await app.data('set-series-state', { seriesId: hour, state: 'pilot', firstOn: '2027-07-06', everyDays: 7, days });
            expect(await plannedDays()).toEqual(before);
        },
    );
});

describe('A series with several videos (Y1, Y4–Y8)', () => {
    let app: TestKernel;

    beforeEach(() => {
        app = TestKernel.boot({ now: '2027-07-01T09:00:00+02:00' });
    });

    afterEach(() => {
        app.close();
    });

    const VIDEOS: SeriesVideoRequest[] = [
        { day: 1, kind: 'blooper' },
        { day: 4, kind: 'performance' },
    ];
    const TWO = { name: 'Two', premise: null, rules: null, videos: VIDEOS, videosPerShoot: 1 };

    const create = async (): Promise<string> => {
        const view = await app.data('create-series', { ...TWO, everyDays: 7, firstOn: '2027-07-06', state: 'active' });
        return view.series.find((series) => series.name === TWO.name)?.id ?? '';
    };
    const plan = async (id: string) => {
        const view = await app.data('show-series-episodes', { seriesId: id });
        return [...[...view.past].reverse(), ...view.upcoming].map((post) => [post.day, post.kind, post.series?.number]);
    };

    it('Undo of a pilot edited to two videos gives its episodes their numbers back', async () => {
        const one = { ...TWO, videos: [{ day: 1, kind: null }] };
        const created = await app.data('create-series', { ...one, everyDays: 1, firstOn: '2027-07-06', state: 'pilot' });
        const id = created.series.find((series) => series.name === TWO.name)?.id ?? '';
        const before = await numbers(id, 20);
        const { days } = await app.data('edit-series', { ...TWO, seriesId: id, everyDays: 7, firstOn: '2027-07-06' });

        await app.data('edit-series', { ...one, seriesId: id, everyDays: 1, firstOn: '2027-07-06', days });
        expect(await numbers(id, 20)).toEqual(before);
    });

    it('Undo of an edit keeps the numbers of a pilot whose first episode is shot', async () => {
        const one = { ...TWO, videos: [{ day: 1, kind: null }] };
        const created = await app.data('create-series', { ...one, everyDays: 1, firstOn: '2027-07-06', state: 'pilot' });
        const id = created.series.find((series) => series.name === TWO.name)?.id ?? '';
        await app.data('set-video-progress', { keys: [`e:${id}:2027-07-06`], progress: 'shot' });
        const before = await numbers(id, 20);
        const { days } = await app.data('edit-series', { ...TWO, seriesId: id, everyDays: 12, firstOn: '2027-07-03' });

        await app.data('edit-series', { ...one, seriesId: id, everyDays: 1, firstOn: '2027-07-06', days });
        expect(await numbers(id, 20)).toEqual(before);
    });

    it('Undo of an edit keeps the numbers right when an episode is shot meanwhile', async () => {
        const id = await create();
        const before = await numbers(id, 20);
        const { days } = await app.data('edit-series', { ...TWO, seriesId: id, firstOn: '2027-07-08' });
        await app.data('set-video-progress', { keys: [`e:${id}:2027-07-08`], progress: 'shot' });

        await app.data('edit-series', { ...TWO, seriesId: id, firstOn: '2027-07-06', days });
        expect(await numbers(id, 20)).toEqual([['2027-07-08', 1], ...before.slice(1)]);
    });

    it('Undo of an edit keeps a later move of a video the edit had not moved', async () => {
        const id = await create();
        const keys = ['2027-07-06', '2027-07-09', '2027-07-13'].map((day) => `e:${id}:${day}`);
        await app.data('set-video-progress', { keys, progress: 'shot' });
        const { days } = await app.data('edit-series', { ...TWO, seriesId: id, everyDays: 7, firstOn: '2027-07-08' });
        const key = `e:${id}:2027-07-13`;
        await app.data('move-post', { key, day: '2027-07-25' });

        await app.data('edit-series', { ...TWO, seriesId: id, everyDays: 7, firstOn: '2027-07-06', days });
        expect(post(await app.data('show-publishing', {}), key)?.day).toBe('2027-07-25');
    });

    it('plans both videos of each week under one number, and writes nothing when the videos are refused', async () => {
        const id = await create();
        expect((await plan(id)).slice(0, 4)).toEqual([
            ['2027-07-06', 'blooper', 1],
            ['2027-07-09', 'performance', 1],
            ['2027-07-13', 'blooper', 2],
            ['2027-07-16', 'performance', 2],
        ]);
        const before = await plan(id);
        for (const videos of [
            [],
            [...VIDEOS, { day: 4, kind: null }],
            [
                { day: 1, kind: null },
                { day: 8, kind: null },
            ],
        ]) {
            const refused = await app.invoke('edit-series', { ...TWO, seriesId: id, videos });
            expect(refused.ok).toBe(false);
        }
        expect(await plan(id)).toEqual(before);
    });

    it('refuses an N too small for a video when the series is resumed, and saves nothing', async () => {
        const id = await create();
        await app.data('set-series-state', { seriesId: id, state: 'paused' });
        const refused = await app.invoke('set-series-state', { seriesId: id, state: 'active', firstOn: '2027-07-06', everyDays: 3 });
        expect(refused).toMatchObject({ ok: false, error: { type: 'series.video_outside_cadence' } });
        const view = await app.data('show-series', {});
        expect(view.series.find((series) => series.id === id)).toMatchObject({ state: 'paused', everyDays: 7, videos: VIDEOS });
    });

    it('moves one video alone', async () => {
        const id = await create();
        const before = await plan(id);
        await app.data('move-post', { key: `e:${id}:2027-07-09`, day: '2027-07-10' });
        expect(await plan(id)).toEqual(before.map(([on, kind, n]) => [on === '2027-07-09' ? '2027-07-10' : on, kind, n]));
    });

    it('refuses to feed the rhythm with it, and a second video to the series the rhythm feeds', async () => {
        const id = await create();
        expect((await app.invoke('choose-rhythm-series', { seriesId: id })).ok).toBe(false);
        const refused = await app.invoke('edit-series', { ...TWO, name: 'Performance', seriesId: PERFORMANCE_SERIES_ID });
        expect(refused.ok).toBe(false);
    });

    it('takes the kind of the video planned on the day of a replacement', async () => {
        const id = await create();
        const song = await new Studio(app).createSong('Burn');
        const added = await app.data('add-post', { day: '2027-07-09', songId: song, kind: null, title: null, notes: null, seriesId: null });
        const key = added.posts.find((post) => post.origin === 'added')?.key ?? '';
        const replaced = await app.data('replace-post-series', { key, seriesId: id });
        expect(replaced.posts.find((post) => post.key === key)?.kind).toBe('performance');
    });

    it('takes the next video as the first one when the first is removed, and keeps its days', async () => {
        const id = await create();
        const view = await app.data('edit-series', { ...TWO, seriesId: id, videos: [{ day: 4, kind: 'performance' }] });
        const series = view.series.find((entry) => entry.id === id);
        expect([series?.firstOn, series?.videos]).toEqual(['2027-07-09', [{ day: 1, kind: 'performance' }]]);
        expect((await plan(id))[0]).toEqual(['2027-07-09', 'performance', 1]);
    });

    it('gives back the running week when a delete is undone', async () => {
        const id = await create();
        app.walkTo('2027-07-07T09:00:00+02:00');
        const before = await plan(id);
        await app.data('delete-series', { seriesId: id });
        const again = await app.data('create-series', { ...TWO, everyDays: 7, firstOn: '2027-07-06', state: 'active' });
        expect(await plan(again.series.find((series) => series.name === TWO.name)?.id ?? '')).toEqual(before);
    });

    const slot = (id: string, day: string): string => `e:${id}:${day}`;
    const shoot = (id: string, ...days: string[]) =>
        app.data('set-video-progress', { keys: days.map((day) => slot(id, day)), progress: 'shot' });
    const done = (id: string, day: string, status: 'done' | 'skipped' = 'done') =>
        app.data('set-post-status', { key: slot(id, day), status });

    it('moves one worked-on video alone, also onto the day of another', async () => {
        const id = await create();
        await shoot(id, '2027-07-13', '2027-07-16', '2027-07-20');
        const before = await plan(id);
        await app.data('move-post', { key: slot(id, '2027-07-09'), day: '2027-07-13' });
        const moved = before.map(([on, kind, n]) => [on === '2027-07-09' ? '2027-07-13' : on, kind, n]);
        expect((await plan(id)).sort()).toEqual(moved.sort());
    });

    it('keeps the episodes together when the first of three videos is removed', async () => {
        const three = [...VIDEOS.slice(0, 1), { day: 3, kind: null }, { day: 5, kind: 'performance' as const }];
        const view = await app.data('create-series', { ...TWO, videos: three, everyDays: 7, firstOn: '2027-07-06', state: 'pilot' });
        const id = view.series.find((series) => series.name === TWO.name)?.id ?? '';
        await done(id, '2027-07-06');
        await shoot(id, '2027-07-08');
        app.walkTo('2027-07-09T09:00:00+02:00');
        await app.data('edit-series', {
            ...TWO,
            seriesId: id,
            videos: [
                { day: 3, kind: null },
                { day: 5, kind: 'performance' },
            ],
        });
        expect((await plan(id)).map(([on, , n]) => [on, n])).toEqual([
            ['2027-07-06', 1],
            ['2027-07-08', 1],
            ['2027-07-10', 1],
            ['2027-07-15', 2],
            ['2027-07-17', 2],
            ['2027-07-22', 3],
            ['2027-07-24', 3],
        ]);
    });

    it('keeps the episode of a video taken out of the series and put back', async () => {
        const id = await create();
        await shoot(id, '2027-07-06', '2027-07-09');
        const before = await plan(id);
        const content = { key: slot(id, '2027-07-09'), songId: null, kind: 'performance' as const, title: 'Take', notes: null };
        await app.data('edit-post', { ...content, seriesId: null });
        await app.data('edit-post', { ...content, seriesId: id });
        expect(await plan(id)).toEqual(before);
    });

    it('R9 counts a pilot episode once all its videos are done or skipped, and Y12 ready ones by episode', async () => {
        const view = await app.data('create-series', { ...TWO, everyDays: 7, firstOn: '2027-07-06', state: 'pilot' });
        const id = view.series.find((series) => series.name === TWO.name)?.id ?? '';
        const series = async () => (await app.data('show-series', {})).series.find((entry) => entry.id === id);
        await shoot(id, '2027-07-06');
        expect((await series())?.readyAhead).toBe(0);
        await shoot(id, '2027-07-09');
        expect((await series())?.readyAhead).toBe(1);
        for (const day of ['2027-07-06', '2027-07-09', '2027-07-13', '2027-07-20']) {
            await done(id, day);
        }
        await done(id, '2027-07-16', 'skipped');
        expect((await series())?.pilot).toMatchObject({ made: 2, decisionDue: false });
        await done(id, '2027-07-23');
        expect((await series())?.pilot).toMatchObject({ made: 3, decisionDue: true });
    });

    it('plans both videos of the new week when From moves after a finished one', async () => {
        const id = await create();
        await done(id, '2027-07-06');
        await done(id, '2027-07-09');
        app.walkTo('2027-07-10T09:00:00+02:00');
        await app.data('edit-series', { ...TWO, seriesId: id, firstOn: '2027-07-12' });
        expect((await plan(id)).slice(0, 4).map(([on, , n]) => [on, n])).toEqual([
            ['2027-07-06', 1],
            ['2027-07-09', 1],
            ['2027-07-12', 2],
            ['2027-07-15', 2],
        ]);
    });

    it('plans no second pair when From moves on a week with both videos shot', async () => {
        const id = await create();
        await shoot(id, '2027-07-06', '2027-07-09');
        await app.data('edit-series', { ...TWO, seriesId: id, firstOn: '2027-07-07' });
        expect((await plan(id)).slice(0, 4).map(([on, , n]) => [on, n])).toEqual([
            ['2027-07-06', 1],
            ['2027-07-09', 1],
            ['2027-07-14', 2],
            ['2027-07-17', 2],
        ]);
    });

    const numbers = async (id: string, count = 4) => (await plan(id)).slice(0, count).map(([on, , n]) => [on, n]);
    const edit = (id: string, fields: { firstOn?: string; everyDays?: number; videos?: SeriesVideoRequest[] }) =>
        app.data('edit-series', { ...TWO, seriesId: id, ...fields });

    it('moves the coming episode by the change of the next first day, and Undo gives the numbers back', async () => {
        const id = await create();
        await done(id, '2027-07-06');
        app.walkTo('2027-07-07T09:00:00+02:00');
        await shoot(id, '2027-07-13');
        const before = await numbers(id, 20);
        await edit(id, { firstOn: '2027-07-12' });
        expect(await numbers(id)).toEqual([
            ['2027-07-06', 1],
            ['2027-07-13', 2],
            ['2027-07-15', 2],
            ['2027-07-19', 3],
        ]);
        await edit(id, { firstOn: '2027-07-06' });
        expect(await numbers(id, 20)).toEqual(before);
    });

    it('gives the numbers back when the removal of the first video is undone', async () => {
        const days = [VIDEOS[0] ?? { day: 1, kind: null }, { day: 5, kind: 'performance' as const }];
        const view = await app.data('create-series', { ...TWO, videos: days, everyDays: 7, firstOn: '2027-07-06', state: 'active' });
        const id = view.series.find((series) => series.name === TWO.name)?.id ?? '';
        await done(id, '2027-07-06');
        await done(id, '2027-07-10');
        app.walkTo('2027-07-12T09:00:00+02:00');
        await shoot(id, '2027-07-13');
        const before = await numbers(id, 20);
        await edit(id, { videos: [{ day: 5, kind: 'performance' }] });
        await edit(id, { videos: days, firstOn: '2027-07-06' });
        expect(await numbers(id, 20)).toEqual(before);
    });

    it('keeps the number of a moved video left alone in its episode', async () => {
        const id = await create();
        await app.data('move-post', { key: slot(id, '2027-07-09'), day: '2027-07-14' });
        await shoot(id, '2027-07-13');
        await app.data('set-series-state', { seriesId: id, state: 'paused' });
        expect(await numbers(id, 2)).toEqual([
            ['2027-07-13', 2],
            ['2027-07-14', 1],
        ]);
    });

    it('keeps the 3 episodes of a pilot when the day of a skipped video changes', async () => {
        const view = await app.data('create-series', { ...TWO, everyDays: 7, firstOn: '2027-07-06', state: 'pilot' });
        const id = view.series.find((series) => series.name === TWO.name)?.id ?? '';
        await done(id, '2027-07-06', 'skipped');
        await done(id, '2027-07-09', 'skipped');
        await edit(id, { videos: [VIDEOS[0] ?? { day: 1, kind: null }, { day: 3, kind: 'performance' }] });
        const open = (await plan(id)).filter(([, , n]) => n !== undefined && n !== null);
        expect(new Set(open.map(([, , n]) => n)).size).toBe(3);
    });

    it('keeps the other video through a pause and its Undo after a shot one was removed', async () => {
        const id = await create();
        await shoot(id, '2027-07-06');
        await edit(id, { videos: [{ day: 4, kind: 'performance' }] });
        const before = await plan(id);
        await app.data('set-series-state', { seriesId: id, state: 'paused' });
        await app.data('set-series-state', { seriesId: id, state: 'active', firstOn: '2027-07-09', everyDays: 7 });
        expect(await plan(id)).toEqual(before);
    });

    const rows = async (id: string) => {
        const view = await app.data('show-series-episodes', { seriesId: id });
        return view.upcoming.map((post) => [post.key, post.day, post.kind, post.series?.number, post.progress]);
    };
    const videosOfEpisodes = async (id: string) => {
        const episodes = new Map<number, string[]>();
        for (const [, kind, n] of await plan(id)) {
            episodes.set(Number(n), [...(episodes.get(Number(n)) ?? []), String(kind)].sort());
        }
        return [...episodes.values()];
    };

    const ONE: SeriesVideoRequest[] = [{ day: 1, kind: 'blooper' }];
    const BACK: SeriesVideoRequest[] = [...ONE, { day: 2, kind: 'performance' }];

    it('gives a day one video after the series goes to one video and back', async () => {
        const id = await create();
        await edit(id, { videos: ONE, everyDays: 3 });
        await shoot(id, '2027-07-09');
        await edit(id, { videos: BACK });
        expect((await rows(id)).slice(0, 4).map(([key, on, , n, progress]) => [key, on, n, progress])).toEqual([
            [slot(id, '2027-07-06'), '2027-07-06', 1, 'unshot'],
            [slot(id, '2027-07-07'), '2027-07-07', 1, 'unshot'],
            [slot(id, '2027-07-09'), '2027-07-09', 2, 'shot'],
            [slot(id, '2027-07-10'), '2027-07-10', 2, 'unshot'],
        ]);
    });

    it('gives each blank video its own number with one video, also one stored with an old week', async () => {
        const id = await create();
        await edit(id, { videos: ONE, everyDays: 3 });
        const whole = await rows(id);
        expect(new Set(whole.map(([, , , n]) => n)).size).toBe(whole.length);
        app.kernel.database.run("UPDATE posts SET episode_from = '2027-07-06' WHERE series_id = :id AND day = '2027-07-09'", { id });
        app.kernel.fillPlan();
        expect(await rows(id)).toEqual(whole);
    });

    it('gives the plan back when the change to one video, or the video added back, is undone', async () => {
        const id = await create();
        const two = await rows(id);
        const toOne = await edit(id, { videos: ONE, everyDays: 3 });
        await app.data('edit-series', { ...TWO, seriesId: id, everyDays: 7, firstOn: '2027-07-06', days: toOne.days });
        expect(await rows(id)).toEqual(two);

        await edit(id, { videos: ONE, everyDays: 3 });
        await shoot(id, '2027-07-09');
        const one = await rows(id);
        const back = await edit(id, { videos: BACK });
        await app.data('edit-series', { ...TWO, seriesId: id, videos: ONE, everyDays: 3, days: back.days });
        expect(await rows(id)).toEqual(one);
    });

    it.each([
        { days: [1, 4], shot: '2027-07-09', removed: 0 },
        { days: [1, 6], shot: '2027-07-11', removed: 0 },
        { days: [1, 4], shot: '2027-07-06', removed: 1 },
        { days: [1, 4], shot: '2027-07-09', removed: 0, rekind: true },
        { days: [1, 6], shot: '2027-07-11', removed: 0, rekind: true },
    ])('gives the plan back when a removal is undone, $days with $shot shot', async ({ days, shot, removed, rekind }) => {
        const id = await create();
        const videos: SeriesVideoRequest[] = [
            { day: days[0] ?? 1, kind: 'blooper' },
            { day: days[1] ?? 4, kind: 'performance' },
        ];
        await edit(id, { videos });
        await shoot(id, shot);
        const before = await rows(id);
        const kept = videos.filter((_, index) => index !== removed);
        await edit(id, { videos: rekind ? kept.map((video) => ({ ...video, kind: null })) : kept });
        await edit(id, { videos, ...(removed === 0 ? { firstOn: '2027-07-06' } : {}) });
        expect(await rows(id)).toEqual(before);
    });

    it('plans the blooper on a day a shot video of an earlier week covers, and keeps it through Undo and a shoot', async () => {
        const id = await create();
        await shoot(id, '2027-07-09');
        await edit(id, { firstOn: '2027-07-11' });
        const before = await plan(id);
        const second = { firstOn: '2027-07-07', everyDays: 8 };
        const { days } = await edit(id, second);
        const after = await rows(id);
        expect(after.slice(0, 4).map(([, on, kind, n, progress]) => [on, kind, n, progress])).toEqual([
            ['2027-07-07', 'blooper', 2, 'unshot'],
            ['2027-07-09', 'performance', 1, 'shot'],
            ['2027-07-10', 'performance', 2, 'unshot'],
            ['2027-07-15', 'blooper', 3, 'unshot'],
        ]);
        app.kernel.fillPlan();
        expect(await rows(id)).toEqual(after);

        await app.data('edit-series', { ...TWO, seriesId: id, firstOn: '2027-07-11', everyDays: 7, days });
        expect(await plan(id)).toEqual(before);
        await edit(id, second);
        expect(await rows(id)).toEqual(after);

        await shoot(id, '2027-07-07');
        app.kernel.fillPlan();
        expect(
            (await rows(id)).filter(([, on]) => on === '2027-07-07' || on === '2027-07-09').map(([key, , , , progress]) => [key, progress]),
        ).toEqual([
            [slot(id, '2027-07-07'), 'shot'],
            [slot(id, '2027-07-09'), 'shot'],
        ]);
        expect((await rows(id)).length).toBe(after.length);
    });

    it('plans the missing blooper of a database already in that state at the next fill', async () => {
        const id = await create();
        await shoot(id, '2027-07-09');
        await edit(id, { firstOn: '2027-07-11' });
        await edit(id, { firstOn: '2027-07-07', everyDays: 8 });
        const whole = await rows(id);
        expect(whole[0]?.slice(1, 3)).toEqual(['2027-07-07', 'blooper']);
        app.kernel.database.run('DELETE FROM posts WHERE blank = 1 AND series_id = :id AND day = :day', { id, day: '2027-07-07' });
        app.kernel.fillPlan();
        expect(await rows(id)).toEqual(whole);
    });

    it.each([
        { to: '2027-07-07', blooper: '2027-07-07' },
        { to: '2027-07-08', blooper: '2027-07-08' },
        { to: '2027-07-05', blooper: '2027-07-05' },
    ])('moves the shot video with its week when From moves to $to, and back', async ({ to, blooper }) => {
        const id = await create();
        await shoot(id, '2027-07-09');
        const before = await rows(id);
        await edit(id, { firstOn: to });
        for (const videos of (await videosOfEpisodes(id)).slice(0, -1)) {
            expect(videos).toEqual(['blooper', 'performance']);
        }
        expect((await rows(id)).slice(0, 2)).toEqual([
            [slot(id, blooper), blooper, 'blooper', 1, 'unshot'],
            [slot(id, '2027-07-09'), '2027-07-09', 'performance', 1, 'shot'],
        ]);
        await edit(id, { firstOn: '2027-07-06' });
        expect(await rows(id)).toEqual(before);
    });

    it.each([
        { to: '2027-07-22', days: ['2027-07-16', '2027-07-22', '2027-07-25'] },
        { to: '2027-07-27', days: ['2027-07-16', '2027-07-27', '2027-07-30'] },
    ])('moves a shot video by the few days only when From moves weeks ahead to $to', async ({ to, days }) => {
        const id = await create();
        app.walkTo('2027-07-14T09:00:00+02:00');
        await shoot(id, '2027-07-16');
        await edit(id, { firstOn: to });
        expect((await rows(id)).slice(0, 3).map(([, day]) => day)).toEqual(days);
    });

    it('moves the episodes to the following week rather than put a shot video in the past', async () => {
        const id = await create();
        app.walkTo('2027-07-05T09:00:00+02:00');
        await shoot(id, '2027-07-06');
        await edit(id, { firstOn: '2027-07-04' });
        expect((await numbers(id, 3)).map(([on]) => on)).toEqual(['2027-07-06', '2027-07-07', '2027-07-14']);
        for (const videos of await videosOfEpisodes(id)) {
            expect(new Set(videos).size).toBe(videos.length);
        }
    });

    it('makes a video added by hand an episode of its own', async () => {
        const id = await create();
        await app.data('add-post', { day: '2027-07-10', songId: null, kind: null, title: 'Extra', notes: null, seriesId: id });
        expect((await plan(id)).slice(0, 4).map(([on, , n]) => [on, n])).toEqual([
            ['2027-07-06', 1],
            ['2027-07-09', 1],
            ['2027-07-10', 2],
            ['2027-07-13', 3],
        ]);
    });

    const planned = async (id: string) => (await plan(id)).slice(0, 4).map(([on, , n]) => [on, n]);

    it('plans the new week when From and a video day change in one save after a finished video', async () => {
        const id = await create();
        await done(id, '2027-07-06');
        app.walkTo('2027-07-07T09:00:00+02:00');
        await edit(id, { firstOn: '2027-07-12', videos: [VIDEOS[0] ?? { day: 1, kind: null }, { day: 5, kind: 'performance' }] });
        expect(await planned(id)).toEqual([
            ['2027-07-06', 1],
            ['2027-07-12', 2],
            ['2027-07-16', 2],
            ['2027-07-19', 3],
        ]);
    });

    it('keeps the other video through a pause after a shot one of the same kind was removed', async () => {
        const id = await create();
        const same: SeriesVideoRequest[] = [
            { day: 1, kind: null },
            { day: 4, kind: null },
        ];
        await edit(id, { videos: same });
        await shoot(id, '2027-07-06');
        await edit(id, { videos: [{ day: 4, kind: null }] });
        const before = await plan(id);
        await app.data('set-series-state', { seriesId: id, state: 'paused' });
        await app.data('set-series-state', { seriesId: id, state: 'active', firstOn: '2027-07-09', everyDays: 7 });
        expect(await plan(id)).toEqual(before);
    });

    it('plans no second video when the day and kind of a shot one change', async () => {
        const id = await create();
        await shoot(id, '2027-07-09');
        await edit(id, { videos: [VIDEOS[0] ?? { day: 1, kind: null }, { day: 3, kind: 'blooper' }] });
        expect((await planned(id)).slice(0, 3)).toEqual([
            ['2027-07-06', 1],
            ['2027-07-09', 1],
            ['2027-07-13', 2],
        ]);
    });

    it('plans a shot video once when one save shifts several videos, and Undo gives the plan back', async () => {
        const id = await create();
        const before: SeriesVideoRequest[] = [
            { day: 1, kind: 'blooper' },
            { day: 3, kind: 'performance' },
            { day: 5, kind: 'studio_bts' },
        ];
        await edit(id, { videos: before, firstOn: '2027-07-07' });
        app.walkTo('2027-07-08T09:00:00+02:00');
        await shoot(id, '2027-07-11');
        const plan0 = await rows(id);
        await edit(id, {
            videos: [
                { day: 1, kind: 'blooper' },
                { day: 5, kind: 'performance' },
                { day: 6, kind: 'studio_bts' },
            ],
        });
        expect((await plan(id)).slice(0, 6)).toEqual([
            ['2027-07-07', 'blooper', 1],
            ['2027-07-11', 'studio_bts', 1],
            ['2027-07-11', 'performance', 1],
            ['2027-07-14', 'blooper', 2],
            ['2027-07-18', 'performance', 2],
            ['2027-07-19', 'studio_bts', 2],
        ]);
        await edit(id, { videos: before });
        expect(await rows(id)).toEqual(plan0);
    });

    it('moves only the changed video when videos of no kind stay on their days', async () => {
        const id = await create();
        const videos = (...days: number[]): SeriesVideoRequest[] => days.map((day) => ({ day, kind: null }));
        await edit(id, { videos: videos(1, 3, 5), firstOn: '2027-07-07' });
        app.walkTo('2027-07-08T09:00:00+02:00');
        await shoot(id, '2027-07-11');
        await edit(id, { videos: videos(1, 5, 6) });
        expect((await rows(id)).slice(0, 5).map(([, on, , n, progress]) => [on, n, progress])).toEqual([
            ['2027-07-11', 1, 'shot'],
            ['2027-07-12', 1, 'unshot'],
            ['2027-07-14', 2, 'unshot'],
            ['2027-07-18', 2, 'unshot'],
            ['2027-07-19', 2, 'unshot'],
        ]);
    });

    it.each([
        { shot: '2027-07-06', first: ['2027-07-06', 'blooper'], other: ['2027-07-06', 'performance'] },
        { shot: '2027-07-09', first: ['2027-07-09', 'performance'], other: ['2027-07-09', 'blooper'] },
    ])('plans the worked-on video once when two swap days, $shot shot', async ({ shot, first, other }) => {
        const id = await create();
        await shoot(id, shot);
        await edit(id, {
            videos: [
                { day: 1, kind: 'performance' },
                { day: 4, kind: 'blooper' },
            ],
        });
        expect((await plan(id)).slice(0, 3).map(([on, kind]) => [on, kind])).toEqual([first, other, ['2027-07-13', 'performance']]);
    });

    it('plans no second video when a shot one had its kind changed by hand and its day changes', async () => {
        const id = await create();
        await shoot(id, '2027-07-09');
        const key = slot(id, '2027-07-09');
        await app.data('edit-post', { key, songId: null, kind: 'cover_reveal', title: null, notes: null });
        await edit(id, { videos: [VIDEOS[0] ?? { day: 1, kind: null }, { day: 3, kind: 'performance' }] });
        expect((await planned(id)).slice(0, 3)).toEqual([
            ['2027-07-06', 1],
            ['2027-07-09', 1],
            ['2027-07-13', 2],
        ]);
    });

    it.each([
        ['From moves', { firstOn: '2027-07-09' }, ['2027-07-09', '2027-07-12'], ['2027-07-23', '2027-07-26']],
        ['N changes', { firstOn: '2027-07-06', everyDays: 10 }, ['2027-07-06', '2027-07-09'], ['2027-07-26', '2027-07-29']],
    ])('plans the video on the old day of a shot one when %s, apart from it', async (_, fields, first, third) => {
        const id = await create();
        await shoot(id, '2027-07-16');
        await edit(id, fields);
        const planned = [
            [first[0], 'blooper', 1, 'unshot'],
            [first[1], 'performance', 1, 'unshot'],
            ['2027-07-16', 'performance', 2, 'shot'],
            ['2027-07-16', 'blooper', 2, 'unshot'],
            [third[0], 'blooper', 3, 'unshot'],
            [third[1], 'performance', 3, 'unshot'],
        ];
        const sorted = async () => (await state(id)).map((row) => row.join()).sort();
        expect(await sorted()).toEqual(planned.map((row) => row.join()).sort());
        const filled = await rows(id);
        app.kernel.fillPlan();
        expect(await rows(id)).toEqual(filled);

        await shoot(id, '2027-07-16a');
        app.kernel.fillPlan();
        expect((await state(id)).filter(([on]) => on === '2027-07-16').map((row) => row[3])).toEqual(['shot', 'shot']);
        await edit(id, { firstOn: '2027-07-06', everyDays: 7 });
        expect((await numbers(id, 6)).slice(2, 4)).toEqual([
            ['2027-07-16', 2],
            ['2027-07-16', 2],
        ]);
        expect((await state(id)).filter(([, , n]) => n === 2).map((row) => row[3])).toEqual(['shot', 'shot']);
        await edit(id, fields);
        expect(await sorted()).toHaveLength(6);
    });

    it.each([{ firstOn: '2027-07-09' }, { firstOn: '2027-07-06', everyDays: 10 }])(
        'gives the plan back when the save %o is undone',
        async (fields) => {
            const id = await create();
            await shoot(id, '2027-07-16');
            const before = await state(id);
            await edit(id, fields);
            await edit(id, { firstOn: '2027-07-06', everyDays: 7 });
            expect(await state(id)).toEqual(before);
        },
    );

    it('marks done and moves the video planned on an old day without touching the shot one', async () => {
        const id = await create();
        await shoot(id, '2027-07-16');
        await edit(id, { firstOn: '2027-07-09' });
        const shot = async () => (await rows(id)).find(([key]) => key === slot(id, '2027-07-16'));
        const before = await shot();
        await done(id, '2027-07-16a');
        expect(await shot()).toEqual(before);
        await done(id, '2027-07-16a', 'skipped');
        await app.data('move-post', { key: slot(id, '2027-07-16a'), day: '2027-07-17' });
        expect(await shot()).toEqual(before);
    });

    const state = async (id: string) => (await rows(id)).slice(0, 6).map(([, ...row]) => row);

    it('keeps a shot video as its week’s video when From and N change together, and Undo gives the plan back', async () => {
        const id = await create();
        await shoot(id, '2027-07-09');
        const before = await state(id);
        await edit(id, { firstOn: '2027-07-05', everyDays: 8 });
        expect((await state(id)).slice(0, 4)).toEqual([
            ['2027-07-05', 'blooper', 1, 'unshot'],
            ['2027-07-09', 'performance', 1, 'shot'],
            ['2027-07-13', 'blooper', 2, 'unshot'],
            ['2027-07-16', 'performance', 2, 'unshot'],
        ]);
        await edit(id, { firstOn: '2027-07-06', everyDays: 7 });
        expect(await state(id)).toEqual(before);
    });

    it('keeps each week worked on at its rank when only N changes', async () => {
        const id = await create();
        await shoot(id, '2027-07-16', '2027-07-20');
        await edit(id, { firstOn: '2027-07-06', everyDays: 8 });
        expect((await state(id)).slice(2)).toEqual([
            ['2027-07-14', 'blooper', 2, 'unshot'],
            ['2027-07-16', 'performance', 2, 'shot'],
            ['2027-07-20', 'blooper', 3, 'shot'],
            ['2027-07-25', 'performance', 3, 'unshot'],
        ]);
    });

    it('records the day really covered when the first video is removed with a new N, and Undo gives the week back', async () => {
        const id = await create();
        await shoot(id, '2027-07-09');
        const before = await state(id);
        await edit(id, { firstOn: '2027-07-06', everyDays: 10, videos: [{ day: 4, kind: 'performance' }] });
        expect((await state(id)).slice(0, 2)).toEqual([
            ['2027-07-09', 'performance', 1, 'shot'],
            ['2027-07-19', 'performance', 2, 'unshot'],
        ]);
        await edit(id, { firstOn: '2027-07-06', everyDays: 7, videos: VIDEOS });
        expect(await state(id)).toEqual(before);
    });

    it('keeps a started week where it is and moves the later ones to a shorter N, and saves nothing when N is refused', async () => {
        const id = await create();
        app.walkTo('2027-07-07T09:00:00+02:00');
        await shoot(id, '2027-07-09', '2027-07-16');
        const before = await state(id);
        expect((await app.invoke('edit-series', { ...TWO, seriesId: id, everyDays: 3 })).ok).toBe(false);
        expect(await state(id)).toEqual(before);
        await edit(id, { firstOn: '2027-07-13', everyDays: 5 });
        expect((await state(id)).slice(0, 3)).toEqual([
            ['2027-07-09', 'performance', 1, 'shot'],
            ['2027-07-13', 'blooper', 2, 'unshot'],
            ['2027-07-16', 'performance', 2, 'shot'],
        ]);
    });

    it('keeps a started week and the next one apart when the first video is removed with a new N', async () => {
        const id = await create();
        app.walkTo('2027-07-07T09:00:00+02:00');
        await shoot(id, '2027-07-09', '2027-07-16');
        await edit(id, { firstOn: '2027-07-06', everyDays: 10, videos: [{ day: 4, kind: 'performance' }] });
        expect((await state(id)).slice(0, 3)).toEqual([
            ['2027-07-09', 'performance', 1, 'shot'],
            ['2027-07-16', 'performance', 2, 'shot'],
            ['2027-07-29', 'performance', 3, 'unshot'],
        ]);
    });
});
