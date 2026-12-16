import { describe, expect, it } from 'vitest';
import { ClipSource, type ClipFacts } from '../../../../src/main/Domain/Publishing/ClipSources';
import { FootageStock } from '../../../../src/main/Domain/Publishing/FootageStock';
import { PostKind } from '../../../../src/main/Domain/Publishing/PostKind';
import { PlanReader } from '../../../../src/main/Domain/Publishing/PlanReader';
import type { Post } from '../../../../src/main/Domain/Publishing/Post';
import { PostOrigin } from '../../../../src/main/Domain/Publishing/PostOrigin';
import type { PublishingPlan } from '../../../../src/main/Domain/Publishing/PublishingPlan';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import type { Id } from '../../../../src/main/Domain/Shared/Id';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';
import { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';
import { filledPlan, type ClipSpec, type World, type WorldOptions } from '../../../support/PublishingWorld';

type Row = [string, string, string, string | null, string[], number | null];

const EP_SHOT = { EP: { video_shoot: { status: WorkStatus.Done, on: '2027-08-13' } } };
const SHOOT = { release: 'EP' as const, key: 'video_shoot' as const };

const SNH_CLIPS: ClipSpec[] = [
    {
        name: 'C1',
        song: 'SNH',
        kind: PostKind.GuitarPlaythrough,
        step: SHOOT,
        ready: '2027-08-13',
        post: { step: { release: 'EP', key: 'tracklist_reveal' } },
    },
    { name: 'C2', song: 'SNH', kind: PostKind.GuitarPlaythrough, step: SHOOT, ready: '2027-08-13' },
    { name: 'C3', song: 'SNH', kind: PostKind.Performance, step: SHOOT, ready: '2027-08-13' },
];

const ONE_USED: ClipSpec[] = SNH_CLIPS.map((clip) => (clip.name === 'C2' ? { ...clip, used: '2027-08-16' } : clip));

const scenario = (clips: readonly ClipSpec[] | undefined, extra: Partial<WorldOptions> = {}): WorldOptions => ({
    until: '2027-10-31',
    steps: EP_SHOT,
    ...(clips === undefined ? {} : { clips }),
    ...extra,
});

function toRows(world: World, plan: PublishingPlan): Row[] {
    return plan.posts.map((post) => [
        post.day.toString(),
        post.origin === PostOrigin.Rhythm ? `r:${post.day.toString()}` : world.name(post.key.toString()),
        world.songName(post.songId),
        post.kind,
        post.clipIds.map((id) => world.name(id)),
        post.stockLeft,
    ]);
}

function rows(options: WorldOptions): Row[] {
    const { world, plan } = filledPlan(options);
    return toRows(world, plan);
}

const facts = (over: Omit<Partial<ClipFacts>, 'linkId'> & { linkId: string }): ClipFacts => ({
    songId: 'SONG' as Id<'Song'>,
    kind: PostKind.GuitarPlaythrough,
    source: ClipSource.VideoShoot,
    releaseId: 'EP' as Id<'Release'>,
    stepId: null,
    shootId: null,
    readyOn: Day.of('2027-08-13'),
    postKey: null,
    usedOn: null,
    ...over,
    linkId: over.linkId as Id<'FileLink'>,
});

const SONG = 'SONG' as Id<'Song'>;

describe('the footage stock (J9)', () => {
    it('starts at the catalogue day and counts the clips of the song ready, not picked and not used by that day, whatever their kind', () => {
        const stock = FootageStock.of(
            [
                facts({ linkId: 'A', readyOn: Day.of('2027-08-13') }),
                facts({ linkId: 'B', readyOn: Day.of('2027-08-20'), kind: PostKind.Performance }),
                facts({ linkId: 'C', readyOn: Day.of('2027-08-13'), usedOn: Day.of('2027-08-16') }),
                facts({ linkId: 'D', readyOn: Day.of('2027-08-13') }),
                facts({ linkId: 'E', readyOn: Day.of('2027-08-20'), kind: null }),
            ],
            (clip) => clip.linkId === 'D',
        );
        expect(stock.catalogueDay(SONG)?.toString()).toBe('2027-08-13');
        expect(stock.governs(SONG, Day.of('2027-08-12'))).toBe(false);
        expect(stock.left(SONG, Day.of('2027-08-13'))).toBe(2);
        expect(stock.left(SONG, Day.of('2027-08-16'))).toBe(1);
        expect(stock.left(SONG, Day.of('2027-08-20'))).toBe(3);
    });

    it('never counts a clip without a song', () => {
        const stock = FootageStock.of([facts({ linkId: 'A', songId: null })], () => false);
        expect(stock.catalogueDay(SONG)).toBeNull();
    });

    it('consumes one clip per post without a pick, from the catalogue day only', () => {
        const stock = FootageStock.of([facts({ linkId: 'A' }), facts({ linkId: 'B' })], () => false);
        stock.record(Day.of('2027-08-10'), SONG, false);
        stock.record(Day.of('2027-08-14'), SONG, true);
        expect(stock.left(SONG, Day.of('2027-08-14'))).toBe(2);
        stock.record(Day.of('2027-08-14'), SONG, false);
        stock.record(Day.of('2027-08-16'), SONG, false);
        expect(stock.left(SONG, Day.of('2027-08-16'))).toBe(0);
    });

    it('takes no clip for a post while none is left, so the posts before a shoot never eat its rushes', () => {
        const stock = FootageStock.of(
            [
                facts({ linkId: 'OLD', readyOn: Day.of('2027-08-01'), usedOn: Day.of('2027-08-01') }),
                facts({ linkId: 'A', readyOn: Day.of('2027-08-20') }),
                facts({ linkId: 'B', readyOn: Day.of('2027-08-20') }),
            ],
            () => false,
        );
        for (const day of ['2027-08-05', '2027-08-10', '2027-08-15']) {
            stock.record(Day.of(day), SONG, false);
        }
        expect(stock.left(SONG, Day.of('2027-08-20'))).toBe(2);
        stock.record(Day.of('2027-08-22'), SONG, false);
        expect(stock.left(SONG, Day.of('2027-08-22'))).toBe(1);
    });
});

describe('scenario 5 (§6.4): the footage example', () => {
    const at = (list: Row[], day: string, label: string): Row | undefined => list.find((row) => row[0] === day && row[1] === label);

    it('plans no clip and no stock count with no clip in the library', () => {
        const list = rows(scenario(undefined));
        expect(list.every((row) => row[4].length === 0 && row[5] === null)).toBe(true);
    });

    it('takes the picked guitar playthrough to the tracklist reveal and counts the rest', () => {
        const list = rows(scenario(SNH_CLIPS));
        expect(at(list, '2027-08-20', 's:EP-cover_reveal')?.slice(2)).toEqual(['SNH', 'cover_reveal', [], 2]);
        expect(at(list, '2027-09-03', 's:EP-tracklist_reveal')?.slice(2)).toEqual(['SNH', 'tracklist_montage', ['C1'], 1]);
    });

    it('counts one clip fewer once one is used', () => {
        const list = rows(scenario(ONE_USED));
        expect(at(list, '2027-08-20', 's:EP-cover_reveal')?.[5]).toBe(1);
        expect(at(list, '2027-09-03', 's:EP-tracklist_reveal')?.[5]).toBe(0);
    });

    it('property 8: adding clips changes no post before their ready day', () => {
        const before = rows(scenario(undefined)).filter(([day]) => day < '2027-08-13');
        expect(rows(scenario(ONE_USED)).filter(([day]) => day < '2027-08-13')).toEqual(before);
    });

    it('property 9: ticking, skipping or reopening a post, picked or not, changes neither the stock nor any other post', () => {
        const options = scenario(SNH_CLIPS);
        const { world, rows: stored } = filledPlan(options);
        const read = (changed: readonly Post[]): Row[] => toRows(world, PlanReader.read({ ...world.input, records: changed }));
        const base = read(stored);
        const target = stored.filter((post) => post.slot()?.origin === PostOrigin.Rhythm && post.day().toString() >= '2027-08-13');
        for (const post of [target[1], target[4]].flatMap((one) => (one === undefined ? [] : [one]))) {
            const key = `r:${post.day().toString()}`;
            for (const status of [WorkStatus.Done, WorkStatus.Skipped, WorkStatus.InProgress]) {
                const changed = read(
                    stored.map((one) => (one === post ? one.withStatus(status, Instant.of('2027-08-01T00:00:00Z')) : one)),
                );
                expect(
                    changed.filter((row) => row[1] !== key),
                    `${key} ${status}`,
                ).toEqual(base.filter((row) => row[1] !== key));
            }
        }
    });

    it('property 10: clips never change which song a post goes to', () => {
        const songs = (list: Row[]): string[][] => list.map(([day, key, song]) => [day, key, song]);
        expect(songs(rows(scenario(ONE_USED)))).toEqual(songs(rows(scenario(undefined))));
    });

    it('a release-week post takes from the song’s stock like any other post, whatever the clip’s kind', () => {
        const clips: ClipSpec[] = [{ name: 'C9', song: 'SNH', kind: PostKind.OutNow, step: SHOOT, ready: '2027-09-17' }];
        const out = rows(scenario(clips)).find((row) => row[1] === 'w:EP:0:0');
        expect(out?.slice(2)).toEqual(['SNH', null, [], 1]);
    });
});
