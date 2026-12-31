import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PostView, SeriesListView } from '../../../../src/contract/views';
import { Studio } from '../../../support/Studio';
import { TestKernel } from '../../../support/TestKernel';

const HOUR = {
    name: '1 Hour / 1 Song',
    premise: null,
    rules: null,
    videos: [{ day: 1, kind: null }],
    videosPerShoot: 1,
    everyDays: 7,
    firstOn: '2027-07-06',
    state: 'pilot',
};

const rows = (app: TestKernel): Record<string, unknown>[] =>
    app.kernel.database.all('SELECT id, slot, day, song_id, kind, status, series_id, blank, title, notes FROM posts ORDER BY id');

describe('The plan stored as rows (V2, V3)', () => {
    let app: TestKernel;
    let dm: string;

    const hourId = (list: SeriesListView): string => list.series.find((series) => series.name === HOUR.name)?.id ?? '';
    const view = () => app.data('show-publishing', {});
    const byDay = async (origin: PostView['origin']): Promise<Record<string, string>> =>
        Object.fromEntries((await view()).posts.filter((post) => post.origin === origin).map((post) => [post.day, post.key]));

    beforeEach(async () => {
        app = TestKernel.boot({ now: '2027-07-01T09:00:00+02:00' });
        dm = await new Studio(app).createSong('Darkest Memories');
        await app.data('start-promotion', { songId: dm, on: '2027-07-01' });
    });

    afterEach(() => {
        app.close();
    });

    it('fills a blank row for every rhythm day after a command, and nothing twice', () => {
        const stored = rows(app);
        const rhythm = stored.filter((row) => String(row['slot']).startsWith('r:'));
        expect(rhythm.length).toBeGreaterThan(20);
        expect(rhythm.every((row) => row['blank'] === 1 && row['song_id'] === dm)).toBe(true);
        expect(new Set(rhythm.map((row) => row['day'])).size).toBe(rhythm.length);
        app.kernel.fillPlan();
        expect(rows(app)).toEqual(stored);
    });

    it('fills again at a new day: only the new horizon days appear, and no row Louis touched changes', async () => {
        const key = (await byDay('rhythm'))['2027-07-03'] ?? '';
        await app.data('set-post-status', { key, status: 'in_progress' });
        const before = rows(app);
        app.clock.set('2027-07-03T09:00:00+02:00');
        app.kernel.fillPlan();
        const after = rows(app);
        const untouched = before.filter((row) => row['blank'] === 0);
        expect(after.filter((row) => row['blank'] === 0)).toEqual(untouched);
        expect(after.length).toBeGreaterThan(before.length - 2);
        const days = after.filter((row) => String(row['slot']).startsWith('r:')).map((row) => String(row['day']));
        expect(days).toContain('2027-08-28');
    });

    it('fills at boot, leaving a populated database as it was', () => {
        const second = TestKernel.boot({ now: '2027-07-01T09:00:00+02:00', userDataDir: app.dir.join('userData') });
        try {
            expect(rows(second)).toEqual(rows(app));
        } finally {
            second.kernel.close();
        }
    });

    it('moves an episode to a later day: its series starts again from there and Undo brings every day back', async () => {
        const hour = hourId(await app.data('create-series', HOUR));
        const episodes = await byDay('episode');
        expect(Object.keys(episodes)).toEqual(['2027-07-06', '2027-07-13', '2027-07-20']);
        const second = episodes['2027-07-13'] ?? '';
        const moved = await app.data('move-post', { key: second, day: '2027-07-15' });
        expect(moved.series).toMatchObject({ id: hour, firstOn: '2027-07-06' });
        const upcoming = (await app.data('show-series-episodes', { seriesId: hour })).upcoming.map((episode) => episode.day);
        expect(upcoming).toEqual(['2027-07-06', '2027-07-15', '2027-07-22']);
        expect(app.kernel.database.get('SELECT first_on FROM series WHERE id = :hour', { hour })).toEqual({ first_on: '2027-07-15' });
        expect(app.kernel.database.get('SELECT blank FROM posts WHERE slot = :slot', { slot: `e:${hour}:2027-07-06` })).toEqual({
            blank: 0,
        });
        await app.data('restore-post-days', { days: moved.days, remove: null, series: moved.series });
        expect(Object.keys(await byDay('episode'))).toEqual(['2027-07-06', '2027-07-13', '2027-07-20']);
        expect(app.kernel.database.get('SELECT first_on FROM series WHERE id = :hour', { hour })).toEqual({ first_on: '2027-07-06' });
    });

    const worked = async (...days: string[]): Promise<void> => {
        const rhythm = await byDay('rhythm');
        await app.data('set-video-progress', { keys: days.map((day) => rhythm[day] ?? ''), progress: 'shot' });
    };
    const shot = async (): Promise<Record<string, string>> =>
        Object.fromEntries((await view()).posts.filter((post) => post.progress === 'shot').map((post) => [post.key, post.day]));
    const moveBack = async (key: string, day: string): Promise<void> => {
        const current = (await view()).posts.find((post) => post.key === key)?.day ?? '';
        const entry = { key, day, left: { day: current, status: 'todo' as const }, blankAsOf: null };
        await app.data('restore-post-days', { days: [entry], remove: null, series: null });
    };
    const bonus = (day: string) => ({ day, songId: null, kind: null, title: 'Bonus', notes: null });

    it('puts every worked-on video back when the Undo of a move follows a slide off an episode day', async () => {
        await app.data('create-series', { ...HOUR, state: 'active' });
        await worked('2027-07-11', '2027-07-15');
        const before = await shot();
        const moved = await app.data('move-post', { key: (await byDay('episode'))['2027-07-13'] ?? '', day: '2027-07-04' });
        expect(await shot()).not.toEqual(before);
        await app.data('restore-post-days', { days: moved.days, remove: null, series: moved.series });
        expect(await shot()).toEqual(before);
    });

    it('puts every worked-on video back when the Undo of a delete follows a slide off an episode day', async () => {
        await app.data('create-series', { ...HOUR, state: 'active' });
        await worked('2027-07-11', '2027-07-15');
        app.clock.advance(1000);
        const { key } = await app.data('add-post', { ...bonus('2027-07-11'), days: [] });
        const before = await shot();
        const deleted = await app.data('delete-post', { key: key ?? '' });
        expect(await shot()).not.toEqual(before);
        await app.data('add-post', { ...bonus('2027-07-11'), days: deleted.days });
        expect(await shot()).toEqual(before);
    });

    it('puts every worked-on video back when the Undo of an add follows a slide off an episode day', async () => {
        await app.data('create-series', { ...HOUR, state: 'active' });
        await worked('2027-07-15', '2027-07-17', '2027-07-19');
        const second = (await byDay('rhythm'))['2027-07-17'] ?? '';
        await moveBack(second, '2027-07-15');
        const before = await shot();
        const added = await app.data('add-post', bonus('2027-07-13'));
        expect(await shot()).not.toEqual(before);
        await app.data('restore-post-days', {
            days: added.days,
            remove: { key: added.key ?? '', left: added.left ?? { day: '', status: 'todo' } },
            series: null,
        });
        expect(await shot()).toEqual(before);
    });

    it('keeps the episodes Louis worked on where they are when the first day changes', async () => {
        const hour = hourId(await app.data('create-series', HOUR));
        const episodes = await byDay('episode');
        await app.data('set-post-status', { key: episodes['2027-07-13'] ?? '', status: 'in_progress' });
        const fields = {
            seriesId: hour,
            name: HOUR.name,
            premise: null,
            rules: null,
            videos: [{ day: 1, kind: null }],
            videosPerShoot: 1,
            everyDays: 7,
            firstOn: '2027-07-10',
        };
        await app.data('edit-series', fields);
        const after = await byDay('episode');
        expect(Object.keys(after)).toEqual(['2027-07-10', '2027-07-13', '2027-07-17']);
        expect(after['2027-07-13']).toBe(episodes['2027-07-13']);
        await app.data('edit-series', { ...fields, firstOn: '2027-07-06' });
        expect(Object.keys(await byDay('episode'))).toEqual(['2027-07-06', '2027-07-13', '2027-07-20']);
    });

    it('Pause then Undo gives the same keys and statuses', async () => {
        const hour = hourId(await app.data('create-series', HOUR));
        await app.data('set-post-status', { key: (await byDay('episode'))['2027-07-06'] ?? '', status: 'done' });
        const before = (await view()).posts.filter((post) => post.origin === 'episode').map((post) => [post.key, post.day, post.status]);
        await app.data('set-series-state', { seriesId: hour, state: 'paused' });
        await app.data('set-series-state', { seriesId: hour, state: 'pilot', firstOn: '2027-07-06', everyDays: 7 });
        const after = (await view()).posts.filter((post) => post.origin === 'episode').map((post) => [post.key, post.day, post.status]);
        expect(after).toEqual(before);
    });

    it('a pilot is out only when three of its episodes are done', async () => {
        await app.data('create-series', HOUR);
        const episodes = await byDay('episode');
        app.clock.set('2027-07-21T09:00:00+02:00');
        app.kernel.fillPlan();
        expect((await app.data('show-next', {})).pilotsDue).toEqual([]);
        for (const day of ['2027-07-06', '2027-07-13']) {
            await app.data('set-post-status', { key: episodes[day] ?? '', status: 'done' });
        }
        expect((await app.data('show-next', {})).pilotsDue).toEqual([]);
        await app.data('set-post-status', { key: episodes['2027-07-20'] ?? '', status: 'done' });
        expect((await app.data('show-next', {})).pilotsDue.map((pilot) => pilot.name)).toEqual([HOUR.name]);
    });

    it('1 Hour / 1 Song: the second episode in the cut does not make the third one out', async () => {
        app.close();
        app = TestKernel.boot({ now: '2026-12-01T09:00:00+01:00' });
        dm = await new Studio(app).createSong('Darkest Memories');
        await app.data('start-promotion', { songId: dm, on: '2026-12-16' });
        await app.data('configure-publishing', {
            everyDays: 1,
            dayBefore: 1,
            releaseDay: 3,
            dayAfter: 1,
            platforms: ['instagram'],
            shootBatch: 20,
        });
        const hour = hourId(await app.data('create-series', { ...HOUR, firstOn: '2026-12-09' }));
        const first = (await byDay('episode'))['2026-12-09'] ?? '';
        app.walkTo('2026-12-09T09:00:00+01:00');
        const moved = await app.data('move-post', { key: first, day: '2026-12-10' });
        await app.data('set-post-status', { key: first, status: 'done' });
        expect(moved.series).toMatchObject({ id: hour, firstOn: '2026-12-09' });
        app.walkTo('2026-12-16T09:00:00+01:00');
        const episodes = await byDay('episode');
        expect(Object.keys(episodes)).toEqual(['2026-12-17', '2026-12-24']);
        await app.data('move-post', { key: episodes['2026-12-17'] ?? '', day: '2026-12-16' });
        await app.data('set-video-progress', { keys: [episodes['2026-12-17'] ?? ''], progress: 'shot' });
        const list = await app.data('show-series-episodes', { seriesId: hour });
        expect(list.upcoming.map((episode) => [episode.day, episode.series?.number])).toEqual([
            ['2026-12-16', 2],
            ['2026-12-23', 3],
        ]);
        expect(list.past.map((episode) => [episode.day, episode.series?.number, episode.status])).toEqual([['2026-12-10', 1, 'done']]);
        expect((await app.data('show-next', {})).pilotsDue).toEqual([]);
        const series = (await app.data('show-series', {})).series.find((one) => one.id === hour);
        expect(series?.pilot).toMatchObject({ made: 1, decisionDue: false });
        const days = (await view()).posts.filter((post) => post.day >= '2026-12-16' && post.day <= '2026-12-30');
        const perDay = new Map<string, string[]>();
        for (const post of days) {
            perDay.set(post.day, [...(perDay.get(post.day) ?? []), post.origin]);
        }
        expect(
            [...perDay.values()].filter(
                (origins) => origins.filter((origin) => origin === 'rhythm').length > 0 && origins.includes('episode'),
            ),
        ).toEqual([]);
        expect(
            rows(app)
                .filter((row) => row['series_id'] === hour)
                .map((row) => row['slot']),
        ).toHaveLength(3);
    });

    it('keeps the four rows Louis has on 1 Hour / 1 Song as they are and adds no episode', async () => {
        app.close();
        app = TestKernel.boot({ now: '2026-12-16T09:00:00+01:00' });
        dm = await new Studio(app).createSong('Darkest Memories');
        await app.data('start-promotion', { songId: dm, on: '2026-12-16' });
        const hour = `01K${'H'.repeat(23)}`;
        const at = '2026-12-01T09:00:00.000Z';
        const db = app.kernel.database;
        db.run(
            `INSERT INTO series (id, name, state, every_days, first_on, cadence_before, created_at, updated_at)
                VALUES (:hour, :name, 'pilot', 7, '2026-12-09', '2026-12-08:7:2026-12-15', :at, :at)`,
            { hour, name: HOUR.name, at },
        );
        const episodes: [string, string, string, string | null, string | null][] = [
            ['2026-12-08', '2026-12-08', 'skipped', at, null],
            ['2026-12-09', '2026-12-10', 'done', at, null],
            ['2026-12-15', '2026-12-23', 'todo', null, null],
            ['2026-12-16', '2026-12-16', 'todo', null, at],
        ];
        episodes.forEach(([slot, day, status, completed, shot], index) => {
            db.run(
                `INSERT INTO posts (id, slot, day, moved, blank, song_id, status, completed_at, shot_at, series_id, created_at, updated_at)
                    VALUES (:id, :slot, :day, :moved, 0, NULL, :status, :completed, :shot, :hour, :at, :at)`,
                {
                    id: `01KE${String(index).padStart(22, '0')}`,
                    slot: `e:${hour}:${slot}`,
                    day,
                    moved: slot === day ? 0 : 1,
                    status,
                    completed,
                    shot,
                    hour,
                    at,
                },
            );
        });
        const before = rows(app).filter((row) => row['series_id'] === hour);
        app.kernel.fillPlan();
        expect(rows(app).filter((row) => row['series_id'] === hour)).toEqual(before);
        const list = await app.data('show-series-episodes', { seriesId: hour });
        expect(list.upcoming.map((episode) => [episode.day, episode.series?.number])).toEqual([
            ['2026-12-16', 2],
            ['2026-12-23', 3],
        ]);
        expect(list.past.find((episode) => episode.day === '2026-12-10')?.series?.number).toBe(1);
        expect((await app.data('show-next', {})).pilotsDue).toEqual([]);
        const series = (await app.data('show-series', {})).series.find((one) => one.id === hour);
        expect(series?.pilot).toMatchObject({ made: 1, decisionDue: false });
        const days = (await view()).posts.filter((post) => post.day >= '2026-12-16');
        const episodeDays = new Set(days.filter((post) => post.origin === 'episode').map((post) => post.day));
        expect(days.filter((post) => post.origin === 'rhythm' && episodeDays.has(post.day))).toEqual([]);
        expect(rows(app).filter((row) => row['blank'] === 1 && row['series_id'] === hour)).toEqual([]);
    });

    it('gives a clip picked on a computed rhythm day a row with that key', () => {
        const at = '2027-07-01T09:00:00.000Z';
        const db = app.kernel.database;
        db.run(
            `INSERT INTO file_links (id, absolute_path, is_directory, kind, song_id, added_at)
                VALUES ('01KL${'0'.repeat(22)}', '/tmp/injust-orphan-pick.mov', 0, 'other', :dm, :at)`,
            { dm, at },
        );
        db.run(`INSERT INTO clips (link_id, post_key, created_at, updated_at) VALUES ('01KL${'0'.repeat(22)}', 'r:2027-07-10', :at, :at)`, {
            at,
        });
        db.run("DELETE FROM posts WHERE slot IS NOT NULL AND slot GLOB 'r:*' AND day = '2027-07-10'");
        app.kernel.fillPlan();
        const stored = rows(app).filter((row) => row['slot'] === 'r:2027-07-10');
        expect(stored).toHaveLength(1);
        expect([stored[0]?.['blank'], stored[0]?.['day']]).toEqual([0, '2027-07-10']);
        expect(rows(app).filter((row) => row['day'] === '2027-07-10' && String(row['slot']).startsWith('r:'))).toHaveLength(1);
    });
});
