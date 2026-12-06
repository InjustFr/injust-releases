import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PostView, PublishingView, SeriesListView, SeriesView } from '../../../../src/contract/views';
import { PERFORMANCE_SERIES_ID } from '../../../../src/main/Infrastructure/Persistence/Sqlite/SeriesSeed';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';
import { writeMp4 } from '../../../support/VideoFixtures';

const failure = (type: string, params: Record<string, unknown> = {}) => ({ ok: false, error: { type, params, violations: [] } });

const FIELDS = {
    name: '1 Hour / 1 Inspiration',
    premise: 'One hour, one idea.',
    rules: null,
    kind: null,
    featuresSongs: false,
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
            kind: 'performance',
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
        expect(episodes.map((episode) => [episode.day, episode.series?.number, episode.seriesFixed, episode.song])).toEqual([
            ['2027-07-06', 1, true, null],
            ['2027-07-13', 2, true, null],
            ['2027-07-20', 3, true, null],
        ]);
        expect(post(view, 'r:2027-07-07')).toBeUndefined();
        expect(post(view, 'r:2027-07-05')?.series).toMatchObject({ id: PERFORMANCE_SERIES_ID, name: 'Performance' });
        app.clock.set('2027-07-20T09:00:00+02:00');
        expect((await app.data('show-next', {})).pilotsDue).toEqual([{ id: hour, name: HOUR.name }]);
    });

    it('edit-series renames and changes the cadence from a later day, keeping the earlier slots', async () => {
        const view = await app.data('edit-series', { seriesId: hour, ...FIELDS, name: 'One Hour', everyDays: 3, firstOn: '2027-07-10' });
        expect(named(view, 'One Hour')).toMatchObject({ everyDays: 3, firstOn: '2027-07-10' });
        const days = (await app.data('show-series-episodes', { seriesId: hour })).upcoming.map((episode) => episode.day);
        expect(days).toEqual(['2027-07-06', '2027-07-10', '2027-07-13']);
        expect(await app.invoke('edit-series', { seriesId: hour, ...FIELDS, name: 'performance' })).toEqual(failure('series.name_taken'));
    });

    it('set-series-state pauses from today and an Undo with the same cadence brings every episode back', async () => {
        const before = await app.data('show-series-episodes', { seriesId: hour });
        const paused = await app.data('set-series-state', { seriesId: hour, state: 'paused' });
        expect(named(paused, HOUR.name)).toMatchObject({ state: 'paused', firstOn: null, next: null });
        expect(await app.invoke('set-series-state', { seriesId: hour, state: 'pilot' })).toEqual(failure('series.no_cadence'));
        await app.data('set-series-state', { seriesId: hour, state: 'pilot', firstOn: '2027-07-06', everyDays: 7 });
        expect(await app.data('show-series-episodes', { seriesId: hour })).toEqual(before);
        expect(await app.invoke('set-series-state', { seriesId: PERFORMANCE_SERIES_ID, state: 'paused' })).toEqual(
            failure('series.feeds_rhythm'),
        );
    });

    it('delete-series is refused while a post or a picked clip names the series, or the rhythm feeds it', async () => {
        await app.data('set-post-status', { key: episodeKey('2027-07-06'), status: 'done' });
        expect(await app.invoke('delete-series', { seriesId: hour })).toEqual(failure('series.has_episodes'));
        expect(await app.invoke('delete-series', { seriesId: PERFORMANCE_SERIES_ID })).toEqual(failure('series.feeds_rhythm'));
        const gear = named(await app.data('create-series', { ...HOUR, name: 'Gear' }), 'Gear').id;
        const take = writeMp4(app.dir.join('Shoot', 'gear_take1.mov'));
        const linked = await app.data('link-files', { target: { type: 'song', id: dm }, paths: [take], kind: null });
        const linkId = linked.linked[0]?.id ?? '';
        await app.data('pick-clip', { linkId, postKey: `e:${gear}:2027-07-06` });
        expect(await app.invoke('delete-series', { seriesId: gear })).toEqual(failure('series.has_episodes'));
        await app.data('unpick-clip', { linkId });
        expect((await app.data('delete-series', { seriesId: gear })).series.map((series) => series.name)).toEqual([
            'Performance',
            HOUR.name,
        ]);
    });

    it('choose-rhythm-series feeds another series from today, and choosing the earlier one back restores both exactly', async () => {
        await app.data('set-series-state', { seriesId: hour, state: 'active' });
        const rows = (): unknown =>
            app.kernel.database.all('SELECT id, state, every_days, first_on, cadence_before FROM series ORDER BY id');
        const before = rows();
        const chosen = await app.data('choose-rhythm-series', { seriesId: hour });
        expect(chosen.rhythmSeries).toEqual({ id: hour, name: HOUR.name });
        expect(named(chosen, 'Performance').state).toBe('paused');
        expect(named(chosen, HOUR.name)).toMatchObject({ state: 'active', feedsRhythm: true, firstOn: null });
        expect(post(await app.data('show-publishing', {}), 'r:2027-07-03')?.series?.id).toBe(hour);
        await app.data('choose-rhythm-series', { seriesId: PERFORMANCE_SERIES_ID });
        expect(rows()).toEqual(before);
        await app.data('set-series-state', { seriesId: hour, state: 'ended' });
        expect(await app.invoke('choose-rhythm-series', { seriesId: hour })).toEqual(failure('series.ended'));
        const none = await app.data('choose-rhythm-series', { seriesId: null });
        expect([none.rhythmSeries, post(await app.data('show-publishing', {}), 'r:2027-07-03')?.series]).toEqual([null, null]);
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

    it('Y7 edit-post puts a post in a series or none, Back to the plan restores its default, and an episode keeps its series', async () => {
        const base = { key: 'r:2027-07-03', songId: dm, kind: null, title: null, notes: null };
        const assigned = await app.data('edit-post', { ...base, seriesId: hour });
        expect(post(assigned, 'r:2027-07-03')?.series).toEqual({ id: hour, name: HOUR.name, number: 1 });
        expect(post(assigned, episodeKey('2027-07-06'))?.series?.number).toBe(2);
        const none = await app.data('edit-post', { ...base, seriesId: null });
        expect(post(none, 'r:2027-07-03')?.series).toBeNull();
        const reset = await app.data('reset-post', { key: 'r:2027-07-03' });
        expect(post(reset, 'r:2027-07-03')?.series?.id).toBe(PERFORMANCE_SERIES_ID);
        expect(await app.invoke('edit-post', { ...base, key: episodeKey('2027-07-06'), seriesId: null })).toEqual(
            failure('post.episode_series_fixed'),
        );
    });

    it('Y7 add-post adds an episode by hand, a song-less one kept by its series', async () => {
        const added = await app.data('add-post', { day: '2027-07-08', songId: null, kind: null, title: null, notes: null, seriesId: hour });
        const episode = added.posts.find((candidate) => candidate.origin === 'added' && candidate.day === '2027-07-08');
        expect(episode?.series).toEqual({ id: hour, name: HOUR.name, number: 2 });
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
});
