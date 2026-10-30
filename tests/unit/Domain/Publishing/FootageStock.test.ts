import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ClipSource, type ClipFacts } from '../../../../src/main/Domain/Publishing/ClipSources';
import { FootageStock } from '../../../../src/main/Domain/Publishing/FootageStock';
import { PostKind } from '../../../../src/main/Domain/Publishing/PostKind';
import { PublishingPlanner } from '../../../../src/main/Domain/Publishing/PublishingPlanner';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import type { Id } from '../../../../src/main/Domain/Shared/Id';
import { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';
import { buildWorld, type ClipSpec, type RecordSpec, type WorldOptions } from '../../../support/PublishingWorld';

type Row = [string, string, string, string | null, string[], number | null];

const GOLDEN = JSON.parse(readFileSync(join(import.meta.dirname, 'golden', 'scenario5.json'), 'utf8')) as Record<string, Row[]>;
const golden = (name: string): Row[] => GOLDEN[name] ?? [];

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

function rows(options: WorldOptions): Row[] {
    const world = buildWorld(options);
    return PublishingPlanner.plan(world.input).posts.map((post) => [
        post.day.toString(),
        world.name(post.key.toString()),
        world.songName(post.songId),
        post.kind,
        post.clipIds.map((id) => world.name(id)),
        post.stockLeft,
    ]);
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
    it('plans exactly promo-spec’s posts with no clip in the library', () => {
        expect(rows(scenario(undefined))).toEqual(golden('s5_without'));
    });

    it('takes the picked guitar playthrough to the tracklist reveal and counts the rest', () => {
        expect(rows(scenario(SNH_CLIPS))).toEqual(golden('s5'));
    });

    it('counts one clip fewer once one is used', () => {
        expect(rows(scenario(ONE_USED))).toEqual(golden('s5_used'));
    });

    it('property 8: adding clips changes no post before their ready day', () => {
        const before = rows(scenario(undefined)).filter(([day]) => day < '2027-08-13');
        expect(rows(scenario(ONE_USED)).filter(([day]) => day < '2027-08-13')).toEqual(before);
    });

    it('property 9: ticking, skipping or reopening a post, picked or not, changes neither the stock nor any other post', () => {
        const base = rows(scenario(SNH_CLIPS));
        const keyOf = (row: Row): string => row[1];
        const others = (list: Row[], key: string): Row[] => list.filter((row) => keyOf(row) !== key);
        for (const key of ['r:2027-09-09', 'r:2027-10-07']) {
            const row = base.find((candidate) => keyOf(candidate) === key);
            expect(row, key).toBeDefined();
            for (const status of [WorkStatus.Done, WorkStatus.Skipped, WorkStatus.InProgress]) {
                const record: RecordSpec = {
                    name: 'REC',
                    slot: { rhythm: key.slice(2) },
                    day: key.slice(2),
                    song: row?.[2] as RecordSpec['song'],
                    kind: (row?.[3] ?? null) as PostKind | null,
                    status,
                };
                const changed = rows(scenario(SNH_CLIPS, { records: [record] }));
                expect(others(changed, key), `${key} ${status}`).toEqual(others(base, key));
                const withPick = rows(
                    scenario(
                        [
                            ...SNH_CLIPS,
                            { name: 'C4', song: 'SNH', kind: PostKind.LyricClip, step: SHOOT, ready: '2027-08-13', post: { slot: key } },
                        ],
                        {
                            records: [record],
                        },
                    ),
                );
                const pickedBase = rows(
                    scenario([
                        ...SNH_CLIPS,
                        { name: 'C4', song: 'SNH', kind: PostKind.LyricClip, step: SHOOT, ready: '2027-08-13', post: { slot: key } },
                    ]),
                );
                expect(others(withPick, key), `${key} ${status} picked`).toEqual(others(pickedBase, key));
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
