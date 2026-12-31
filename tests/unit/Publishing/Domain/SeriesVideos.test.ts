import { describe, expect, it } from 'vitest';
import { PlanFill } from '../../../../src/main/Publishing/Domain/PlanFill';
import { PlanReader } from '../../../../src/main/Publishing/Domain/PlanReader';
import type { Post } from '../../../../src/main/Publishing/Domain/Post';
import { PostKind } from '../../../../src/main/Publishing/Domain/PostKind';
import { SeriesState } from '../../../../src/main/Publishing/Domain/SeriesState';
import type { Id } from '../../../../src/main/Shared/Domain/Id';
import { Instant } from '../../../../src/main/Shared/Domain/Instant';
import { WorkStatus } from '../../../../src/main/Shared/Domain/WorkStatus';
import { buildWorld, fillRows, type RecordSpec, type SeriesSpec, type WorldOptions } from '../../../support/PublishingWorld';

const NOW = Instant.of('2027-07-01T08:00:00Z');
const BTS = PostKind.Performance;
const SERIES: SeriesSpec = { name: 'Hour', first: '2027-07-06', everyDays: 7, kind: null, others: [{ day: 4, kind: BTS }] };
const worked = (name: string, on: string, status: WorkStatus, from = '2027-07-06', slot = on): RecordSpec => ({
    name,
    slot: { episode: 'Hour', on: slot },
    from,
    day: on,
    kind: null,
    song: null,
    status,
});

const run = (options: Partial<WorldOptions> = {}, series: SeriesSpec = SERIES) => {
    const world = buildWorld({ until: '2027-07-23', series: [series], ...options });
    const rows = fillRows(world.input);
    let n = 0;
    const again = PlanFill.run({
        ...world.input,
        records: rows,
        now: NOW,
        newId: () => `01KAGAIN${String(n++).padStart(18, '0')}` as Id<'Post'>,
    });
    const id = world.series['Hour']?.id();
    const videos = PlanReader.read({ ...world.input, records: rows })
        .posts.filter((post) => post.seriesId === id)
        .map((post) => [post.day.toString(), post.episode] as const);
    return { again, videos, rows: rows as readonly Post[] };
};

describe('PlanFill with several videos (Y4, Y6)', () => {
    it('plans each video every period, the two of a week sharing a number, and is idempotent', () => {
        const { videos, again, rows } = run();
        expect(videos).toEqual([
            ['2027-07-06', 1],
            ['2027-07-09', 1],
            ['2027-07-13', 2],
            ['2027-07-16', 2],
            ['2027-07-20', 3],
            ['2027-07-23', 3],
        ]);
        expect(rows.find((row) => row.day().toString() === '2027-07-09')?.kind()).toBe(BTS);
        expect(again).toEqual({ create: [], save: [], remove: [] });
    });

    it('keeps both videos when one is moved onto the day of the other', () => {
        const { videos } = run({ records: [worked('moved', '2027-07-13', WorkStatus.Todo, '2027-07-06', '2027-07-09')] });
        expect(videos.filter(([on]) => on === '2027-07-13')).toEqual([
            ['2027-07-13', 1],
            ['2027-07-13', 2],
        ]);
    });

    it('keeps the number of the other video when one is skipped, and of its episode when one moves past the next', () => {
        const skipped = run({ records: [worked('skipped', '2027-07-06', WorkStatus.Skipped)] });
        expect(skipped.videos.slice(0, 3)).toEqual([
            ['2027-07-06', null],
            ['2027-07-09', 1],
            ['2027-07-13', 2],
        ]);
        const moved = run({
            records: [
                worked('skipped', '2027-07-06', WorkStatus.Skipped),
                worked('moved', '2027-07-15', WorkStatus.Todo, '2027-07-06', '2027-07-09'),
            ],
        });
        expect(moved.videos.filter(([on]) => on === '2027-07-13' || on === '2027-07-15')).toEqual([
            ['2027-07-13', 2],
            ['2027-07-15', 1],
        ]);
    });

    it('gives a blank video its new kind', () => {
        const world = buildWorld({ until: '2027-07-23', series: [SERIES] });
        const rows = fillRows(world.input);
        const changed = buildWorld({ until: '2027-07-23', series: [{ ...SERIES, others: [{ day: 4, kind: null }] }] });
        const { save } = PlanFill.run({ ...changed.input, records: rows, now: NOW, newId: () => 'x' as Id<'Post'> });
        expect(save.map((row) => [row.day().toString(), row.kind()])).toEqual([
            ['2027-07-09', null],
            ['2027-07-16', null],
            ['2027-07-23', null],
        ]);
    });

    it('keeps the week a worked-on video when its day changes', () => {
        const { videos } = run(
            { records: [{ ...worked('friday', '2027-07-09', WorkStatus.Done), covers: '2027-07-08' }] },
            { ...SERIES, others: [{ day: 3, kind: BTS }] },
        );
        expect(videos.slice(0, 4)).toEqual([
            ['2027-07-06', 1],
            ['2027-07-09', 1],
            ['2027-07-13', 2],
            ['2027-07-15', 2],
        ]);
    });

    it('plans 3 pilot episodes, a skipped video adding nothing and a skipped episode adding one', () => {
        const pilot = { ...SERIES, state: SeriesState.Pilot };
        const until = '2027-08-06';
        expect(run({ until }, pilot).videos).toHaveLength(6);
        expect(run({ until, records: [worked('one', '2027-07-06', WorkStatus.Skipped)] }, pilot).videos).toHaveLength(6);
        const both = [worked('one', '2027-07-06', WorkStatus.Skipped), worked('two', '2027-07-09', WorkStatus.Skipped)];
        expect(run({ until, records: both }, pilot).videos).toHaveLength(8);
    });
});

describe('PlanFill when a worked video covers another day than its key (Y5)', () => {
    it('plans the video of its old day under a key of its own, once', () => {
        const moved = { ...worked('moved', '2027-07-16', WorkStatus.Done, '2027-07-16'), covers: '2027-07-19' };
        const { rows, again, videos } = run({ records: [moved] }, { ...SERIES, first: '2027-07-09' });
        const there = rows.filter((row) => row.day().toString() === '2027-07-16').map((row) => row.key().toString());
        expect(there).toHaveLength(2);
        expect(there.filter((key) => key.endsWith('2027-07-16a'))).toHaveLength(1);
        expect(videos.map(([on]) => on)).not.toContain('2027-07-19');
        expect(again).toEqual({ create: [], save: [], remove: [] });
    });
});
