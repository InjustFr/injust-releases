import { describe, expect, it } from 'vitest';
import { PlanFill } from '../../../../src/main/Publishing/Domain/PlanFill';
import type { Post } from '../../../../src/main/Publishing/Domain/Post';
import { PostKind } from '../../../../src/main/Publishing/Domain/PostKind';
import { PostOrigin } from '../../../../src/main/Publishing/Domain/PostOrigin';
import { SeriesState } from '../../../../src/main/Publishing/Domain/SeriesState';
import { Instant } from '../../../../src/main/Shared/Domain/Instant';
import type { Id } from '../../../../src/main/Shared/Domain/Id';
import { WorkStatus } from '../../../../src/main/Shared/Domain/WorkStatus';
import { buildWorld, fillRows, filledPlan, type RecordSpec, type WorldOptions } from '../../../support/PublishingWorld';

const NOW = Instant.of('2027-07-01T08:00:00Z');
const OPTIONS: WorldOptions = { until: '2027-08-26' };

const days = (rows: readonly Post[], origin: PostOrigin): string[] =>
    rows
        .filter((row) => (row.slot()?.origin ?? PostOrigin.Added) === origin)
        .map((row) => row.day().toString())
        .sort();

const refill = (options: WorldOptions) => {
    const world = buildWorld(options);
    const rows = fillRows(world.input);
    let n = 0;
    const again = PlanFill.run({
        ...world.input,
        records: rows,
        now: NOW,
        newId: () => `01KAGAIN${String(n++).padStart(18, '0')}` as Id<'Post'>,
    });
    return { world, rows, again };
};

describe('PlanFill (V2, V3)', () => {
    it('gives every rhythm day with a song in rotation exactly one video, and nothing on the others', () => {
        const { world, plan } = filledPlan(OPTIONS);
        const byDay = new Map<string, number>();
        for (const post of plan.posts.filter((one) => one.origin !== PostOrigin.Week && !one.day.isBefore(world.input.today))) {
            byDay.set(post.day.toString(), (byDay.get(post.day.toString()) ?? 0) + 1);
        }
        for (let day = world.input.today; !day.isAfter(world.input.until); day = day.plus(1)) {
            const grid = world.input.settings.onGrid(day);
            const count = byDay.get(day.toString()) ?? 0;
            const steps = plan.posts.filter((one) => one.day.equals(day) && one.origin === PostOrigin.Step).length;
            expect(count, day.toString()).toBe(grid ? Math.max(1, steps) : steps);
        }
    });

    it('is idempotent: filling the filled plan changes nothing', () => {
        const { again } = refill({ ...OPTIONS, series: [{ name: 'Hour', first: '2027-07-14', everyDays: 7 }] });
        expect(again).toEqual({ create: [], save: [], remove: [] });
    });

    it('creates the rows blank, and no row before today', () => {
        const { rows, world } = refill(OPTIONS);
        expect(rows.every((row) => row.isBlank() && !row.day().isBefore(world.input.today))).toBe(true);
        expect(rows.every((row) => /^r:[0-9A-Z]{26}$/.test(row.key().toString()) || row.slot()?.origin === PostOrigin.Week)).toBe(true);
    });

    it('never touches a row that is not blank', () => {
        const records: RecordSpec[] = [
            {
                name: 'done',
                slot: { rhythm: '2027-07-03' },
                day: '2027-07-03',
                song: 'DM',
                kind: PostKind.Countdown,
                status: WorkStatus.Done,
            },
            { name: 'moved', slot: { rhythm: '2027-07-05' }, day: '2027-07-12', song: 'LSFU', kind: null, status: WorkStatus.Todo },
            { name: 'week', slot: { release: 'LS', offset: -1, n: 0 }, day: '2027-07-20', song: 'DM', kind: null, status: WorkStatus.Todo },
            { name: 'added', slot: null, day: '2027-07-07', song: null, kind: null, title: 'Card', status: WorkStatus.Todo },
        ];
        const world = buildWorld({ ...OPTIONS, records, marks: [{ song: 'SNH', day: '2027-06-01', mark: 'start' }] });
        const before = Object.values(world.records).map((post) => JSON.stringify(post.toState()));
        const rows = fillRows(world.input);
        const after = rows.filter((row) => !row.isBlank()).map((row) => JSON.stringify(row.toState()));
        expect(after.sort()).toEqual(before.sort());
        const twelfth = rows.filter((row) => row.day().toString() === '2027-07-12');
        expect(twelfth).toHaveLength(1);
        expect(rows.filter((row) => row.day().toString() === '2027-07-07' && row.slot()?.origin === PostOrigin.Rhythm)).toHaveLength(0);
    });

    it('plans a blank episode on each slot of an active series, taking the place of the rhythm row, with no song', () => {
        const { rows } = refill({ ...OPTIONS, series: [{ name: 'Hour', first: '2027-07-14', everyDays: 7, kind: PostKind.Performance }] });
        expect(days(rows, PostOrigin.Episode)).toEqual([
            '2027-07-14',
            '2027-07-21',
            '2027-07-28',
            '2027-08-04',
            '2027-08-11',
            '2027-08-18',
            '2027-08-25',
        ]);
        const episode = rows.find((row) => row.slot()?.isEpisode() === true);
        expect([episode?.songId(), episode?.kind(), episode?.isBlank()]).toEqual([null, PostKind.Performance, true]);
        expect(rows.filter((row) => row.day().toString() === '2027-07-14')).toHaveLength(1);
    });

    it('holds one slot per video worked on: that of its own week, or its day when it has no week', () => {
        const shot = (on: string, covers: string, from?: string): RecordSpec => ({
            name: on,
            slot: { episode: 'Two', on },
            ...(from === undefined ? {} : { from }),
            covers,
            day: on,
            song: null,
            kind: PostKind.Performance,
            status: WorkStatus.Done,
        });
        const planned = (record: RecordSpec): string[] =>
            days(
                refill({
                    until: '2027-07-14',
                    series: [{ name: 'Two', first: '2027-07-07', everyDays: 8, others: [{ day: 4, kind: PostKind.Performance }] }],
                    records: [record],
                }).rows.filter((row) => row.isBlank()),
                PostOrigin.Episode,
            );
        expect(planned(shot('2027-07-09', '2027-07-07', '2027-07-04'))).toEqual(['2027-07-07', '2027-07-10']);
        expect(planned(shot('2027-07-09', '2027-07-10', '2027-07-07'))).toEqual(['2027-07-07']);
        expect(planned(shot('2027-07-09', '2027-07-07'))).toEqual(['2027-07-10']);
    });

    it('plans a pilot only while fewer than three episodes are not skipped', () => {
        const options: WorldOptions = {
            ...OPTIONS,
            series: [{ name: 'Hour', first: '2027-07-02', everyDays: 7, state: SeriesState.Pilot }],
        };
        expect(days(refill(options).rows, PostOrigin.Episode)).toEqual(['2027-07-02', '2027-07-09', '2027-07-16']);
        const skipped: RecordSpec = {
            name: 'S',
            slot: { episode: 'Hour', on: '2027-07-02' },
            day: '2027-07-02',
            song: null,
            kind: null,
            status: WorkStatus.Skipped,
        };
        expect(days(refill({ ...options, records: [skipped] }).rows, PostOrigin.Episode)).toEqual([
            '2027-07-02',
            '2027-07-09',
            '2027-07-16',
            '2027-07-23',
        ]);
    });

    it('keeps the slot of a replaced episode taken, and does not count it towards the pilot', () => {
        const replaced: RecordSpec = {
            name: 'R',
            slot: { episode: 'Hour', on: '2027-07-02' },
            day: '2027-07-02',
            song: 'DM',
            kind: null,
            status: WorkStatus.Todo,
            series: null,
        };
        const options: WorldOptions = {
            ...OPTIONS,
            series: [{ name: 'Hour', first: '2027-07-02', everyDays: 7, state: SeriesState.Pilot }],
            records: [replaced],
        };
        expect(days(refill(options).rows, PostOrigin.Episode)).toEqual(['2027-07-02', '2027-07-09', '2027-07-16', '2027-07-23']);
    });

    it('removes the blank episodes of a paused series and keeps the ones Louis worked on', () => {
        const options: WorldOptions = { ...OPTIONS, series: [{ name: 'Hour', first: '2027-07-14', everyDays: 7 }] };
        const planned = fillRows(buildWorld(options).input);
        expect(days(planned, PostOrigin.Episode)).toHaveLength(7);
        const worked: RecordSpec = {
            name: 'W',
            slot: { episode: 'Hour', on: '2027-07-21' },
            day: '2027-07-21',
            song: null,
            kind: null,
            status: WorkStatus.InProgress,
        };
        const paused = buildWorld({
            ...options,
            series: [{ name: 'Hour', first: null, everyDays: 7, state: SeriesState.Paused }],
            records: [worked],
        });
        expect(
            days(
                fillRows({
                    ...paused.input,
                    records: [...planned.filter((row) => row.slot()?.isEpisode() !== true), ...Object.values(paused.records)],
                }),
                PostOrigin.Episode,
            ),
        ).toEqual(['2027-07-21']);
    });

    it('re-plans the blank episodes on the days of a new cadence and keeps the one a video already holds', () => {
        const first = buildWorld({ ...OPTIONS, series: [{ name: 'Hour', first: '2027-07-14', everyDays: 7 }] });
        const planned = fillRows(first.input);
        const edited = buildWorld({ ...OPTIONS, series: [{ name: 'Hour', first: '2027-07-12', everyDays: 10 }] });
        const rows = fillRows({ ...edited.input, records: planned });
        expect(days(rows, PostOrigin.Episode)).toEqual(['2027-07-12', '2027-07-22', '2027-08-01', '2027-08-11', '2027-08-21']);
    });

    it('plans a blank row for each release-week post in range, on top of the rhythm', () => {
        const { rows, world } = refill(OPTIONS);
        const week = rows.filter((row) => row.slot()?.origin === PostOrigin.Week);
        expect(week.length).toBeGreaterThan(0);
        expect(
            week.every((row) => row.songId() !== null && !row.day().isBefore(world.input.today) && !row.day().isAfter(world.input.until)),
        ).toBe(true);
        const sameDay = rows.filter((row) => row.day().toString() === '2027-07-30');
        expect(sameDay.filter((row) => row.slot()?.origin === PostOrigin.Week).length).toBeGreaterThanOrEqual(1);
    });

    it('moves a blank release-week row with its release and drops it when the release no longer makes it', () => {
        const world = buildWorld(OPTIONS);
        const rows = fillRows(world.input);
        const later = buildWorld({ ...OPTIONS, lsD: '2027-08-03' });
        const moved = fillRows({ ...later.input, records: rows });
        expect(days(moved, PostOrigin.Week)).toContain('2027-08-03');
        expect(days(moved, PostOrigin.Week)).not.toContain('2027-07-30');
    });

    it('gives the blank rhythm and release-week rows the series the rhythm feeds, and its kind', () => {
        const { rows, world } = refill({
            ...OPTIONS,
            series: [{ name: 'Perf', first: null, everyDays: 7, kind: PostKind.Performance }],
            rhythmSeries: 'Perf',
        });
        const rhythm = rows.filter((row) => row.slot()?.origin === PostOrigin.Rhythm);
        expect(rhythm.length).toBeGreaterThan(5);
        expect(rhythm.every((row) => row.seriesId() === world.series['Perf']?.id() && row.kind() === PostKind.Performance)).toBe(true);
    });

    it('picks the song of each blank rhythm row from the rotation, the same on every run', () => {
        const a = fillRows(buildWorld(OPTIONS).input).map((row) => [row.day().toString(), row.songId()]);
        const b = fillRows(buildWorld(OPTIONS).input).map((row) => [row.day().toString(), row.songId()]);
        expect(a).toEqual(b);
        expect(a.every(([, song]) => song !== null)).toBe(true);
    });

    it('walks the days forward, so a video Louis already made steers the song of the next blank row', () => {
        const done = (name: string, day: string, song: 'DM' | 'SNH'): RecordSpec => ({
            name,
            slot: { rhythm: day },
            day,
            song,
            kind: null,
            status: WorkStatus.Done,
        });
        const songsOf = (records: RecordSpec[]): (string | null)[] => {
            const world = buildWorld({ ...OPTIONS, records, marks: [{ song: 'SNH', day: '2027-06-01', mark: 'start' }] });
            return fillRows(world.input)
                .filter((row) => row.isBlank() && row.slot()?.origin === PostOrigin.Rhythm)
                .sort((a, b) => a.day().epochDays() - b.day().epochDays())
                .slice(0, 3)
                .map((row) => world.songName(row.songId()));
        };
        const afterDm = songsOf([done('a', '2027-07-01', 'DM')]);
        const afterSnh = songsOf([done('a', '2027-07-01', 'SNH')]);
        expect(afterDm[0]).not.toBe('DM');
        expect(afterSnh[0]).not.toBe('SNH');
        expect(afterDm[1]).not.toBe(afterDm[0]);
        expect(afterSnh[1]).not.toBe(afterSnh[0]);
    });

    it('gives a clip picked on a day that has no row a row with that key, not blank, once', () => {
        const options: WorldOptions = {
            ...OPTIONS,
            clips: [{ name: 'c', song: 'DM', kind: null, step: null, ready: '2027-06-01', post: { slot: 'r:2027-07-10' } }],
        };
        const { rows, again } = refill(options);
        const row = rows.filter((one) => one.key().toString() === 'r:2027-07-10');
        expect(row).toHaveLength(1);
        expect([row[0]?.isBlank(), row[0]?.day().toString()]).toEqual([false, '2027-07-10']);
        expect(rows.filter((one) => one.day().toString() === '2027-07-10' && one.slot()?.origin === PostOrigin.Rhythm)).toHaveLength(1);
        expect(again).toEqual({ create: [], save: [], remove: [] });
    });

    it('gives a picked clip no row when its song is stopped or its day already has a video', () => {
        const clips: WorldOptions['clips'] = [
            { name: 'c', song: 'DM', kind: null, step: null, ready: '2027-06-01', post: { slot: 'r:2027-07-10' } },
        ];
        const keys = (options: WorldOptions): string[] => refill(options).rows.map((row) => row.key().toString());
        expect(keys({ ...OPTIONS, clips })).toContain('r:2027-07-10');
        expect(keys({ ...OPTIONS, clips, marks: [{ song: 'DM', day: '2027-07-01', mark: 'stop' }] })).not.toContain('r:2027-07-10');
        const done: RecordSpec = {
            name: 'done',
            slot: { rhythm: '2027-07-09' },
            day: '2027-07-10',
            song: 'LSFU',
            kind: null,
            status: WorkStatus.Done,
        };
        expect(keys({ ...OPTIONS, clips, records: [done] })).not.toContain('r:2027-07-10');
    });
});

describe('PlanFill, an episode takes its day from a rhythm video (V2, V8, Y5)', () => {
    const HOUR = { name: 'Hour', first: '2027-07-15', everyDays: 7 };
    const video = (name: string, day: string, status: WorkStatus = WorkStatus.Todo): RecordSpec => ({
        name,
        slot: { rhythm: day },
        day,
        song: 'DM',
        kind: null,
        status,
    });
    const blank = (name: string, day: string): RecordSpec => ({ ...video(name, day), blank: true });
    const episode = (day: string, status: WorkStatus = WorkStatus.Todo): RecordSpec => ({
        name: `E${day}`,
        slot: { episode: 'Hour', on: day },
        day,
        song: null,
        kind: null,
        status,
        blank: status === WorkStatus.Todo,
    });
    const added = (day: string): RecordSpec => ({
        name: 'added',
        slot: null,
        day,
        song: null,
        kind: null,
        title: 'Card',
        status: WorkStatus.Todo,
    });

    const run = (records: readonly RecordSpec[], options: WorldOptions = {}) => {
        const { world, rows, again } = refill({ ...OPTIONS, series: [HOUR], records, ...options });
        const dayOf = (name: string): string | undefined =>
            rows
                .find((row) => row.id() === world.records[name]?.id())
                ?.day()
                .toString();
        const on = (day: string): (PostOrigin | undefined)[] =>
            rows.filter((row) => row.day().toString() === day && row.slot()?.origin !== PostOrigin.Week).map((row) => row.slot()?.origin);
        return { world, rows, again, dayOf, on };
    };

    it('leaves only the episode on each of its days, whether the plan is new or stored doubled, and is then stable', () => {
        const shot = [15, 17, 19, 21, 23].map((day) => video(`v${String(day)}`, `2027-07-${String(day)}`));
        for (const records of [shot, [...shot, episode('2027-07-15')]]) {
            const { on, again, dayOf } = run(records);
            expect([on('2027-07-15'), on('2027-07-22')]).toEqual([[PostOrigin.Episode], [PostOrigin.Episode]]);
            expect(['v15', 'v17', 'v19', 'v21', 'v23'].map(dayOf)).toEqual(['17', '19', '21', '23', '25'].map((day) => `2027-07-${day}`));
            expect(again).toEqual({ create: [], save: [], remove: [] });
        }
    });

    it('stops at a blank row or a free day, moving nothing further on', () => {
        for (const next of [[blank('blank', '2027-07-17')], []]) {
            const { dayOf, on } = run([video('a', '2027-07-15'), ...next, video('far', '2027-07-19')]);
            expect([dayOf('a'), dayOf('far'), on('2027-07-17')]).toEqual(['2027-07-17', '2027-07-19', [PostOrigin.Rhythm]]);
        }
    });

    it('keeps the order of the videos that leave one day or several', () => {
        const { dayOf } = run([video('a', '2027-07-15'), video('b', '2027-07-15'), video('c', '2027-07-22'), video('d', '2027-07-23')]);
        expect(['a', 'b', 'c', 'd'].map(dayOf)).toEqual(['2027-07-17', '2027-07-19', '2027-07-23', '2027-07-25']);
    });

    it('jumps over episodes, added posts and published or skipped videos, which stay', () => {
        const { dayOf } = run(
            [
                video('a', '2027-07-15', WorkStatus.InProgress),
                added('2027-07-17'),
                video('done', '2027-07-19', WorkStatus.Done),
                video('skipped', '2027-07-21', WorkStatus.Skipped),
                episode('2027-07-23', WorkStatus.Done),
            ],
            { series: [{ ...HOUR, everyDays: 28 }] },
        );
        expect(['a', 'added', 'done', 'skipped', 'E2027-07-23'].map(dayOf)).toEqual(
            ['25', '17', '19', '21', '23'].map((day) => `2027-07-${day}`),
        );
    });

    it('leaves a published or skipped video on its day, and the video of a skipped episode day', () => {
        const { dayOf } = run([
            video('done', '2027-07-15', WorkStatus.Done),
            video('skipped', '2027-07-22', WorkStatus.Skipped),
            episode('2027-07-29', WorkStatus.Skipped),
            video('kept', '2027-07-29'),
        ]);
        expect(['done', 'skipped', 'kept'].map(dayOf)).toEqual(['2027-07-15', '2027-07-22', '2027-07-29']);
    });

    it('moves a video past the horizon, from today included, and never one before today', () => {
        const { dayOf, rows, world } = run([video('past', '2027-06-30'), video('a', '2027-07-01'), video('last', '2027-07-15')], {
            until: '2027-07-15',
            series: [{ ...HOUR, first: '2027-07-01', everyDays: 14 }],
        });
        expect(['past', 'a', 'last'].map(dayOf)).toEqual(['2027-06-30', '2027-07-03', '2027-07-17']);
        const last = rows.find((row) => row.id() === world.records['last']?.id())?.toState();
        expect({ ...last, day: null, updatedAt: null }).toEqual({ ...world.records['last']?.toState(), day: null, updatedAt: null });
    });

    it('N7 leaves a video a stats row matches on its day, and jumps over it', () => {
        const world = buildWorld({ ...OPTIONS, series: [HOUR], records: [video('a', '2027-07-15'), video('posted', '2027-07-17')] });
        const posted = world.records['posted']?.key().toString() ?? '';
        const rows = fillRows({ ...world.input, matched: new Set([posted]) });
        const dayOf = (name: string) =>
            rows
                .find((row) => row.id() === world.records[name]?.id())
                ?.day()
                .toString();
        expect([dayOf('a'), dayOf('posted')]).toEqual(['2027-07-19', '2027-07-17']);
    });

    it('keeps the release-week posts of the days it crosses', () => {
        const week: RecordSpec = {
            name: 'week',
            slot: { release: 'LS', offset: -1, n: 0 },
            day: '2027-07-17',
            song: 'DM',
            kind: null,
            status: WorkStatus.Todo,
        };
        const { dayOf } = run([video('a', '2027-07-15'), week]);
        expect([dayOf('a'), dayOf('week')]).toEqual(['2027-07-17', '2027-07-17']);
    });
});
