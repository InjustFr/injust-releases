import { describe, expect, it } from 'vitest';
import { Release } from '../../../../src/main/Domain/Catalog/Release';
import { ReleaseTone } from '../../../../src/main/Domain/Catalog/ReleaseTone';
import { Plan } from '../../../../src/main/Domain/Planning/Plan';
import { PostPlatforms } from '../../../../src/main/Domain/Preferences/PostPlatforms';
import { PublishingSettings } from '../../../../src/main/Domain/Preferences/PublishingSettings';
import { PlannedPosts, type PlannedPost } from '../../../../src/main/Domain/Publishing/PlannedPost';
import { PostKey } from '../../../../src/main/Domain/Publishing/PostKey';
import { PostOrigin } from '../../../../src/main/Domain/Publishing/PostOrigin';
import { MarkType } from '../../../../src/main/Domain/Publishing/PromotionMark';
import { PublishingPlanner, type PlannerInput } from '../../../../src/main/Domain/Publishing/PublishingPlanner';
import { SongPromotion } from '../../../../src/main/Domain/Publishing/SongPromotion';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import { newId, type Id } from '../../../../src/main/Domain/Shared/Id';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';
import { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';
import { DefaultStageTemplate } from '../../../../src/main/Domain/Studio/DefaultStageTemplate';
import { Song } from '../../../../src/main/Domain/Studio/Song';
import { buildWorld, type World, type WorldOptions } from '../../../support/PublishingWorld';

const day = (iso: string): Day => Day.of(iso);
const settings = (every: number, before = 1, on = 3, after = 1): PublishingSettings =>
    PublishingSettings.of(every, before, on, after, PostPlatforms.defaults(), 20);

const plan = (world: World, input: Partial<PlannerInput> = {}) => PublishingPlanner.plan({ ...world.input, ...input });

const rows = (world: World, posts: readonly PlannedPost[]): string[] =>
    posts.map(
        (post) =>
            `${post.day.toString()} ${world.name(post.key.toString())} ${world.songName(post.songId)} ${post.kind ?? '-'} ${post.status}`,
    );

const rhythmDays = (posts: readonly PlannedPost[]): string[] =>
    posts.filter((post) => post.key.toString().startsWith('r:')).map((post) => post.day.toString());

const at = (posts: readonly PlannedPost[], key: string, world: World): PlannedPost | undefined =>
    posts.find((post) => world.name(post.key.toString()) === key);

describe('PublishingPlanner properties (§6.9)', () => {
    it('1. the same input gives the same plan', () => {
        const world = buildWorld();
        expect(rows(world, plan(world).posts)).toEqual(rows(world, plan(world).posts));
    });

    it('2. planning on day X and X + 1 gives the same posts, with records and week posts before the first active day', () => {
        const options: WorldOptions = {
            records: [{ name: 'early', slot: null, day: '2027-06-01', song: 'LSFU', kind: 'blooper', status: WorkStatus.Done }],
        };
        const first = buildWorld({ ...options, today: '2027-07-01' });
        const second = buildWorld({ ...options, today: '2027-07-02' });
        expect(rows(second, plan(second).posts)).toEqual(rows(first, plan(first).posts));
    });

    it('3. marking a post changes no other post, except ticking a posting step done before its deadline', () => {
        const base = buildWorld();
        const before = rows(base, plan(base).posts);
        for (const [name, slot, song, kind] of [
            ['rhythm', { rhythm: '2027-07-15' }, 'DM', 'song_story'],
            ['week', { release: 'LS', offset: -1, n: 0 }, 'LSFU', 'countdown'],
        ] as const) {
            for (const status of [WorkStatus.Done, WorkStatus.Skipped, WorkStatus.InProgress]) {
                const recordDay = 'rhythm' in slot ? slot.rhythm : '2027-07-29';
                const world = buildWorld({ records: [{ name, slot, day: recordDay, song, kind, status }] });
                const key = 'rhythm' in slot ? `r:${slot.rhythm}` : 'w:LS:-1:0';
                const after = rows(world, plan(world).posts);
                expect(
                    after.filter((row) => !row.includes(` ${key} `)),
                    `${name} ${status}`,
                ).toEqual(before.filter((row) => !row.includes(` ${key} `)));
                expect(after.find((row) => row.includes(` ${key} `))).toContain(`${song} ${kind} ${status}`);
            }
        }
        const onDeadline = buildWorld({ steps: { LS: { snippet_posted: { status: WorkStatus.Done, on: '2027-07-23' } } } });
        expect(rows(onDeadline, plan(onDeadline).posts).map((row) => row.replace(' done', ' todo'))).toEqual(before);
        const early = buildWorld({ steps: { LS: { snippet_posted: { status: WorkStatus.Done, on: '2027-07-20' } } } });
        const moved = plan(early).posts;
        expect(at(moved, 's:LS-snippet_posted', early)?.day.toString()).toBe('2027-07-20');
        expect(rhythmDays(moved)).not.toContain('2027-07-21');
    });

    it('4. adding or stopping a song never moves a rhythm day', () => {
        const base = buildWorld();
        const stopped = buildWorld({ marks: [{ song: 'LSFU', day: '2027-07-01', mark: 'stop' }] });
        const added = buildWorld({ marks: [{ song: 'PS', day: '2027-06-08', mark: 'start' }] });
        const grid = (posts: readonly PlannedPost[]): boolean => rhythmDays(posts).every((iso) => day(iso).epochDays() % 2 === 0);
        expect([grid(plan(base).posts), grid(plan(stopped).posts), grid(plan(added).posts)]).toEqual([true, true, true]);
        expect(rhythmDays(plan(added).posts)).toEqual(expect.arrayContaining(rhythmDays(plan(base).posts)));
        expect(rhythmDays(plan(stopped).posts)).toEqual(rhythmDays(plan(base).posts));
    });

    it('5. two songs of weights 3 and 1 share the rhythm about 3:1, and nobody waits too long', () => {
        const fresh = Song.create(newId<'Song'>(), 'Fresh', DefaultStageTemplate, Instant.ofEpochMs(1_700_000_000_000));
        const old = Song.create(newId<'Song'>(), 'Old', DefaultStageTemplate, Instant.ofEpochMs(1_700_000_001_000));
        const releases: Release[] = [];
        for (let index = 0; index < 6; index += 1) {
            const release = Release.create(
                newId<'Release'>(),
                `Fresh ${String(index)}`,
                'single',
                day('2027-01-01').plus(index * 28),
                ReleaseTone.Berry,
                Instant.ofEpochMs(1_700_000_000_000 + index),
            );
            release.addTrack(fresh, Instant.ofEpochMs(1_700_000_000_000));
            releases.push(release);
        }
        const catalogue = Release.create(
            newId<'Release'>(),
            'Old',
            'single',
            day('2023-01-06'),
            ReleaseTone.Berry,
            Instant.ofEpochMs(1_700_000_000_000),
        );
        catalogue.addTrack(old, Instant.ofEpochMs(1_700_000_000_000));
        releases.push(catalogue);
        const start = (song: Song): SongPromotion =>
            SongPromotion.of(song.id(), [
                { id: newId<'PromotionMark'>(), day: day('2027-01-02'), mark: MarkType.Start, createdAt: Instant.ofEpochMs(1) },
            ]);
        const result = PublishingPlanner.plan({
            today: day('2027-01-02'),
            until: day('2027-05-01'),
            zone: 'UTC',
            settings: settings(2),
            releases,
            plans: new Map(releases.map((release) => [release.id(), Plan.empty(release.id())])),
            songs: [fresh, old],
            promotions: new Map([fresh, old].map((song) => [song.id(), start(song)])),
            records: [],
            series: [],
            rhythmSeriesId: null,
            clips: [],
        });
        const rhythm = result.posts.filter((post) => post.origin === PostOrigin.Rhythm);
        const freshCount = rhythm.filter((post) => post.songId === fresh.id()).length;
        const oldCount = rhythm.length - freshCount;
        expect(Math.abs(freshCount - 3 * oldCount)).toBeLessThanOrEqual(4);
        for (const [song, weight] of [
            [fresh.id(), 3],
            [old.id(), 1],
        ] as const) {
            let wait = 0;
            for (const post of rhythm) {
                wait = post.songId === song ? 0 : wait + 1;
                expect(wait).toBeLessThanOrEqual(Math.ceil(4 / weight) + 1);
            }
        }
    });

    it('6. moving D moves open release-week posts and records with their keys; closed ones stay where they went out', () => {
        const rehearsal = {
            name: 'REC1',
            slot: { release: 'EP' as const, offset: 0 as const, n: 2 },
            day: '2027-09-17',
            song: 'NGE' as const,
            kind: 'performance' as const,
            status: WorkStatus.Todo,
            notes: 'Film at the rehearsal room',
        };
        const moved = buildWorld({ until: '2027-10-03', epD: '2027-09-24', records: [rehearsal] });
        const posts = plan(moved).posts;
        expect(['w:EP:-1:0', 'w:EP:0:0', 'w:EP:0:2', 'w:EP:1:0'].map((key) => at(posts, key, moved)?.day.toString())).toEqual([
            '2027-09-23',
            '2027-09-24',
            '2027-09-24',
            '2027-09-25',
        ]);
        expect(at(posts, 'w:EP:0:2', moved)?.notes).toBe('Film at the rehearsal room');
        const closed = buildWorld({
            today: '2027-07-29',
            until: '2027-09-01',
            lsD: '2027-08-06',
            steps: {
                LS: {
                    cover_reveal: { status: WorkStatus.Done, on: '2027-07-09' },
                    snippet_posted: { status: WorkStatus.Done, on: '2027-07-23' },
                },
            },
            records: [
                {
                    name: 'REC',
                    slot: { release: 'LS', offset: -1, n: 0 },
                    day: '2027-07-29',
                    song: 'LSFU',
                    kind: 'countdown',
                    status: WorkStatus.Done,
                },
            ],
        });
        const after = plan(closed).posts;
        expect(['s:LS-cover_reveal', 's:LS-snippet_posted', 'w:LS:-1:0'].map((key) => at(after, key, closed)?.day.toString())).toEqual([
            '2027-07-09',
            '2027-07-23',
            '2027-07-29',
        ]);
        expect(after.filter((post) => world(closed, post) === 'w:LS:-1:0')).toHaveLength(1);
    });

    it('7. changing the release-day count keeps each record on its moment (V9)', () => {
        const notes = (n: number) => ({
            name: `M${String(n)}`,
            slot: { release: 'EP' as const, offset: 0 as const, n },
            day: '2027-09-17',
            song: 'SNH' as const,
            kind: 'out_now' as const,
            status: WorkStatus.Todo,
            notes: `note ${String(n)}`,
        });
        const world = buildWorld({ settings: settings(2, 1, 2, 1), records: [notes(1), notes(2)] });
        const posts = plan(world).posts;
        expect(at(posts, 'w:EP:0:2', world)?.notes).toBe('note 2');
        expect(at(posts, 'w:EP:0:2', world)?.outOfPlan).toBe(false);
        expect(at(posts, 'w:EP:0:1', world)?.outOfPlan).toBe(true);
    });

    it('8. a rhythm post takes a song already out after a post of a song not out yet, and the other way round (V6)', () => {
        const world = buildWorld();
        const songs = plan(world)
            .posts.filter((post) => post.day.toString() >= '2027-07-09' && post.day.toString() <= '2027-07-27')
            .map((post) => world.songName(post.songId));
        expect(songs).toEqual(['LSFU', 'DM', 'LSFU', 'DM', 'LSFU', 'DM', 'LSFU', 'LSFU', 'DM', 'LSFU']);
    });
});

function world(target: World, post: PlannedPost): string {
    return target.name(post.key.toString());
}

describe('PublishingPlanner edge cases (§7.4)', () => {
    it('plans nothing when nothing is in rotation and no release week is ahead', () => {
        const empty = buildWorld();
        expect(
            PublishingPlanner.plan({ ...empty.input, releases: [], plans: new Map(), promotions: new Map(), records: [] }).posts,
        ).toEqual([]);
    });

    it('a release without tracks has no week and no posting-step post', () => {
        const world = buildWorld({ epTracks: [] });
        const posts = plan(world).posts;
        expect(posts.some((post) => world.name(post.key.toString()).includes('EP'))).toBe(false);
    });

    it('a release without D has no week and no campaign, but a pinned posting step still has its post', () => {
        const world = buildWorld({ epD: null, steps: { EP: { snippet_posted: { status: WorkStatus.Todo, pinnedOn: '2027-09-10' } } } });
        const posts = plan(world).posts;
        expect(
            posts.filter((post) => world.name(post.key.toString()).includes('EP')).map((post) => world.name(post.key.toString())),
        ).toEqual(['s:EP-snippet_posted']);
        expect(posts.some((post) => post.songId === world.songs.NGE.id())).toBe(false);
    });

    it('settings 0 / 0 / 0 leave no week posts', () => {
        const world = buildWorld({ settings: settings(2, 0, 0, 0) });
        const posts = plan(world).posts;
        expect(posts.some((post) => post.origin === PostOrigin.Week)).toBe(false);
        expect(rhythmDays(posts)).toEqual(expect.arrayContaining(['2027-07-29', '2027-07-31', '2027-08-26', '2027-08-28']));
    });

    it('every day (N = 1) puts one rhythm post a day, release-week days included, a posting step taking its own day', () => {
        const world = buildWorld({ settings: settings(1) });
        const all = plan(world).posts;
        expect(rhythmDays(all)).toEqual(expect.arrayContaining(['2027-07-29', '2027-07-30', '2027-07-31']));
        const posts = all.filter((post) => !post.day.isBefore(day('2027-07-05')) && !post.day.isAfter(day('2027-07-12')));
        expect(rhythmDays(posts)).toEqual([
            '2027-07-05',
            '2027-07-06',
            '2027-07-07',
            '2027-07-08',
            '2027-07-10',
            '2027-07-11',
            '2027-07-12',
        ]);
    });

    it('release-week days before the rule changed keep no rhythm post, so they add no missed video', () => {
        const world = buildWorld({ settings: settings(1), lsD: '2026-12-06', today: '2026-12-10' });
        const days = rhythmDays(plan(world).posts).filter((iso) => iso >= '2026-12-04' && iso <= '2026-12-08');
        expect(days).toEqual(['2026-12-04', '2026-12-06', '2026-12-07', '2026-12-08']);
    });

    it('records on days off a new rhythm show as out of plan; a closed one keeps its status', () => {
        const world = buildWorld({
            settings: settings(3),
            records: [
                {
                    name: 'open',
                    slot: { rhythm: '2027-07-03' },
                    day: '2027-07-03',
                    song: 'DM',
                    kind: 'blooper',
                    status: WorkStatus.InProgress,
                },
                { name: 'out', slot: { rhythm: '2027-07-05' }, day: '2027-07-05', song: 'DM', kind: 'tone_clip', status: WorkStatus.Done },
            ],
        });
        const posts = plan(world).posts;
        const open = at(posts, 'r:2027-07-03', world);
        const out = at(posts, 'r:2027-07-05', world);
        expect([open?.outOfPlan, open?.status, out?.outOfPlan, out?.status, out?.day.toString()]).toEqual([
            true,
            'in_progress',
            true,
            'done',
            '2027-07-05',
        ]);
    });

    it('a record moved onto a release day comes after the week posts; the cap applies to week posts only', () => {
        const world = buildWorld({
            records: [
                {
                    name: 'moved',
                    slot: { rhythm: '2027-07-27' },
                    day: '2027-07-30',
                    moved: true,
                    song: 'DM',
                    kind: 'blooper',
                    status: WorkStatus.Todo,
                },
            ],
        });
        const posts = plan(world).posts.filter((post) => post.day.equals(day('2027-07-30')));
        expect(posts.map((post) => world.name(post.key.toString()))).toEqual(['w:LS:0:0', 'w:LS:0:1', 'w:LS:0:2', 'r:2027-07-27']);
        expect([posts[3]?.moved, posts[3]?.plannedDay?.toString()]).toEqual([true, '2027-07-27']);
    });

    it('a deleted release leaves its records as out of plan', () => {
        const base = buildWorld({
            records: [
                {
                    name: 'eve',
                    slot: { release: 'PS', offset: -1, n: 0 },
                    day: '2027-08-26',
                    song: 'PS',
                    kind: 'countdown',
                    status: WorkStatus.Todo,
                    notes: 'keep',
                },
            ],
        });
        const releases = base.input.releases.filter((release) => release.id() !== base.releases.PS.id());
        const posts = plan(base, { releases }).posts;
        const kept = at(posts, 'w:PS:-1:0', base);
        expect([kept?.outOfPlan, kept?.notes, kept?.day.toString()]).toEqual([true, 'keep', '2027-08-26']);
    });

    it('a posting step pushes later the open videos in its rhythm slot, one after the other (V5)', () => {
        const open = (name: string, on: string, song: 'DM' | 'NGE') => ({
            name,
            slot: { rhythm: on },
            day: on,
            song,
            kind: null,
            status: WorkStatus.Todo,
        });
        const world = buildWorld({ records: [open('a', '2027-07-23', 'DM'), open('b', '2027-07-25', 'NGE')] });
        const result = plan(world);
        const posts = result.posts.filter((post) => !post.day.isBefore(day('2027-07-21')) && !post.day.isAfter(day('2027-07-27')));
        expect(rows(world, posts)).toEqual([
            '2027-07-21 r:2027-07-21 LSFU - todo',
            '2027-07-23 s:LS-snippet_posted LSFU teaser_snippet todo',
            '2027-07-25 r:2027-07-23 DM - todo',
            '2027-07-27 r:2027-07-25 NGE - todo',
        ]);
        expect(result.slotDay(PostKey.rhythm(day('2027-07-23')))?.toString()).toBe('2027-07-25');
    });

    it('a pushed video steps over a closed one and takes the slot of a moved one', () => {
        const world = buildWorld({
            records: [
                { name: 'a', slot: { rhythm: '2027-07-23' }, day: '2027-07-23', song: 'DM', kind: null, status: WorkStatus.Todo },
                { name: 'done', slot: { rhythm: '2027-07-25' }, day: '2027-07-25', song: 'NGE', kind: null, status: WorkStatus.Done },
                {
                    name: 'moved',
                    slot: { rhythm: '2027-07-27' },
                    day: '2027-08-10',
                    moved: true,
                    song: 'SNH',
                    kind: null,
                    status: WorkStatus.Todo,
                },
            ],
        });
        const posts = plan(world).posts.filter((post) => !post.day.isBefore(day('2027-07-23')) && !post.day.isAfter(day('2027-07-27')));
        expect(rows(world, posts)).toEqual([
            '2027-07-23 s:LS-snippet_posted LSFU teaser_snippet todo',
            '2027-07-25 r:2027-07-25 NGE - done',
            '2027-07-27 r:2027-07-23 DM - todo',
        ]);
    });

    it('a posting step whose rhythm slot is closed takes the next one instead', () => {
        const world = buildWorld({
            records: [
                { name: 'done', slot: { rhythm: '2027-07-23' }, day: '2027-07-23', song: 'NGE', kind: null, status: WorkStatus.Done },
            ],
        });
        expect(rhythmDays(plan(world).posts).filter((on) => on >= '2027-07-21' && on <= '2027-07-27')).toEqual([
            '2027-07-21',
            '2027-07-23',
            '2027-07-27',
        ]);
    });

    it('a skipped posting step shows skipped and keeps its rhythm day', () => {
        const world = buildWorld({ steps: { LS: { snippet_posted: { status: WorkStatus.Skipped, on: '2027-07-23' } } } });
        const posts = plan(world).posts;
        expect(at(posts, 's:LS-snippet_posted', world)?.status).toBe('skipped');
        expect(rhythmDays(posts)).not.toContain('2027-07-23');
    });

    it('rhythm and release-week posts name only their song; posting steps keep their step’s kind (V7)', () => {
        const posts = plan(buildWorld({ until: '2027-09-26' })).posts;
        expect(
            posts
                .filter((post) => post.origin === PostOrigin.Rhythm || post.origin === PostOrigin.Week)
                .every((post) => post.kind === null),
        ).toBe(true);
        expect(posts.filter((post) => post.origin === PostOrigin.Step).every((post) => post.kind !== null)).toBe(true);
    });

    it('songs created together with equal scores go to the lower song id', () => {
        const at0 = Instant.ofEpochMs(1_700_000_000_000);
        const songs = ['01K00000000000000000000002', '01K00000000000000000000001'].map((raw) =>
            Song.restore({ ...Song.create(raw as Id<'Song'>, raw, DefaultStageTemplate, at0).toState() }),
        );
        const promotions = new Map(
            songs.map((song) => [
                song.id(),
                SongPromotion.of(song.id(), [
                    { id: newId<'PromotionMark'>(), day: day('2027-07-01'), mark: MarkType.Start, createdAt: at0 },
                ]),
            ]),
        );
        const result = PublishingPlanner.plan({
            today: day('2027-07-01'),
            until: day('2027-07-03'),
            zone: 'UTC',
            settings: settings(2),
            releases: [],
            plans: new Map(),
            songs,
            promotions,
            records: [],
            series: [],
            rhythmSeriesId: null,
            clips: [],
        });
        expect(result.posts.map((post) => post.songId)).toEqual(['01K00000000000000000000001', '01K00000000000000000000002']);
    });

    it('every song stopped leaves the release-week and posting-step posts only', () => {
        const world = buildWorld({
            marks: (['DM', 'LSFU', 'SNH', 'NGE', 'S4', 'S5', 'PS'] as const).map((song) => ({
                song,
                day: '2027-08-21',
                mark: 'stop' as const,
            })),
            until: '2027-09-30',
        });
        const posts = plan(world).posts.filter((post) => !post.day.isBefore(day('2027-08-21')));
        expect(posts.some((post) => post.origin === PostOrigin.Rhythm)).toBe(false);
        expect(posts.filter((post) => post.origin === PostOrigin.Week).length).toBeGreaterThan(0);
        expect(posts.filter((post) => post.origin === PostOrigin.Step).length).toBeGreaterThan(0);
    });

    it('a posting step in another release’s release-week days names that release (V5)', () => {
        const world = buildWorld({ lsD: '2027-09-03', steps: { PS: {} } });
        const target = PublishingPlanner.plan({
            ...world.input,
            releases: world.input.releases.map((release) =>
                release.id() === world.releases.PS.id() ? Release.restore({ ...release.toState(), releaseOn: day('2027-09-10') }) : release,
            ),
        });
        expect(at(target.posts, 's:PS-snippet_posted', world)?.inReleaseWeekOf?.id()).toBe(world.releases.LS.id());
        expect(at(target.posts, 's:LS-video_posted', world)?.inReleaseWeekOf?.id()).toBe(world.releases.PS.id());
    });

    it('a missed post is an open post of a past day, never a posting step', () => {
        const world = buildWorld({ today: '2027-07-20' });
        const posts = plan(world).posts;
        const past = posts.filter((post) => post.day.isBefore(day('2027-07-20')));
        expect(past.filter((post) => post.origin !== PostOrigin.Step).every((post) => PlannedPosts.isMissed(post, day('2027-07-20')))).toBe(
            true,
        );
        const step = at(posts, 's:LS-cover_reveal', world);
        expect(
            step === undefined ? null : [PlannedPosts.isMissed(step, day('2027-07-20')), PlannedPosts.isLate(step, day('2027-07-20'))],
        ).toEqual([false, true]);
    });

    it('plans 200 songs over 3 years in under 100 ms', () => {
        const world = buildWorld({ extraSongs: 193, until: '2030-07-01' });
        const promotions = new Map(world.input.promotions);
        world.input.songs.forEach((song, index) => {
            promotions.set(
                song.id(),
                SongPromotion.of(song.id(), [
                    {
                        id: newId<'PromotionMark'>(),
                        day: day('2027-07-01').plus(index % 90),
                        mark: MarkType.Start,
                        createdAt: Instant.ofEpochMs(index),
                    },
                ]),
            );
        });
        PublishingPlanner.plan({ ...world.input, promotions });
        const runs = Array.from({ length: 5 }, () => {
            const started = performance.now();
            const result = PublishingPlanner.plan({ ...world.input, promotions });
            return { result, elapsed: performance.now() - started };
        });
        expect(runs[0]?.result.posts.length).toBeGreaterThan(500);
        expect(Math.min(...runs.map((run) => run.elapsed))).toBeLessThan(100);
    });
});

describe('PublishingPlanner series (Y5–Y11)', () => {
    const between = (posts: readonly PlannedPost[], from: string, until: string): PlannedPost[] =>
        posts.filter((post) => !post.day.isBefore(day(from)) && !post.day.isAfter(day(until)));
    const episodeRows = (world: World, posts: readonly PlannedPost[]): string[] =>
        posts.map(
            (post) =>
                `${rows(world, [post])[0] ?? ''} ${post.seriesId === null ? '-' : world.songName(post.seriesId)}${post.episode === null ? '' : ` #${String(post.episode)}`}`,
        );
    const weekly = { name: 'Hour', first: '2027-07-14', everyDays: 7 };

    it('Y5 an episode takes the place of the rhythm post from its day and pushes the open rhythm video later', () => {
        const world = buildWorld({
            series: [weekly],
            records: [
                { name: 'open', slot: { rhythm: '2027-07-15' }, day: '2027-07-15', song: 'NGE', kind: null, status: WorkStatus.Todo },
            ],
        });
        expect(episodeRows(world, between(plan(world).posts, '2027-07-13', '2027-07-17'))).toEqual([
            '2027-07-13 r:2027-07-13 LSFU - todo -',
            '2027-07-14 e:Hour:2027-07-14  - todo Hour #1',
            '2027-07-17 r:2027-07-15 NGE - todo -',
        ]);
    });

    it('Y5 with a video every day the episode takes its own day’s rhythm post', () => {
        const world = buildWorld({ settings: settings(1), series: [weekly] });
        const posts = between(plan(world).posts, '2027-07-13', '2027-07-15');
        expect(posts.map((post) => `${post.day.toString()} ${post.origin}`)).toEqual([
            '2027-07-13 rhythm',
            '2027-07-14 episode',
            '2027-07-15 rhythm',
        ]);
    });

    it('Y5 two episodes on a day, or an episode and a posting step, are all planned; only the first takes the rhythm slot', () => {
        const world = buildWorld({
            series: [weekly, { name: 'Gear', first: '2027-07-14', everyDays: 7 }, { name: 'Tease', first: '2027-07-23', everyDays: 28 }],
        });
        const posts = plan(world).posts;
        expect(episodeRows(world, between(posts, '2027-07-14', '2027-07-17'))).toEqual([
            '2027-07-14 e:Hour:2027-07-14  - todo Hour #1',
            '2027-07-14 e:Gear:2027-07-14  - todo Gear #1',
            '2027-07-17 r:2027-07-17 DM - todo -',
        ]);
        expect(episodeRows(world, between(posts, '2027-07-23', '2027-07-25'))).toEqual([
            '2027-07-23 s:LS-snippet_posted LSFU teaser_snippet todo -',
            '2027-07-23 e:Tease:2027-07-23  - todo Tease #1',
            '2027-07-25 r:2027-07-25 DM - todo -',
        ]);
    });

    it('Y5 on a release day the episode takes that day’s rhythm post and the week posts stay on top', () => {
        const world = buildWorld({ settings: settings(1), series: [{ name: 'Hour', first: '2027-07-30', everyDays: 7 }] });
        expect(between(plan(world).posts, '2027-07-30', '2027-07-30').map((post) => post.origin)).toEqual([
            PostOrigin.Week,
            PostOrigin.Week,
            PostOrigin.Week,
            PostOrigin.Episode,
        ]);
    });

    it('Y9 Y10 an episode of a series with songs takes the rotation’s song and counts for V6; one without songs has none', () => {
        const world = buildWorld({
            series: [
                { ...weekly, featuresSongs: true, kind: 'performance' },
                { name: 'Gear', first: '2027-07-16', everyDays: 7 },
            ],
        });
        const posts = plan(world).posts;
        const featured = posts.find(
            (post) =>
                post.key.toString() === PostKey.episode(world.series['Hour']?.id() ?? ('' as Id<'Series'>), day('2027-07-14')).toString(),
        );
        expect([featured?.songId === null, featured?.kind]).toEqual([false, 'performance']);
        const plain = posts.filter((post) => post.seriesId === world.series['Gear']?.id());
        expect(plain.every((post) => post.songId === null && post.kind === null && post.origin === PostOrigin.Episode)).toBe(true);
        const without = buildWorld();
        const rhythmSongs = (candidate: World): string[] =>
            between(plan(candidate).posts, '2027-07-13', '2027-07-21')
                .filter((post) => post.songId !== null)
                .map((post) => candidate.songName(post.songId));
        expect(rhythmSongs(world)).not.toEqual(rhythmSongs(without));
    });

    it('Y5 a moved episode keeps the rhythm slot it took, so moving it adds no video, and a slot the cadence dropped leaves its open record out of the plan', () => {
        const world = buildWorld({
            series: [weekly],
            records: [
                {
                    name: 'moved',
                    slot: { episode: 'Hour', on: '2027-07-14' },
                    day: '2027-07-19',
                    moved: true,
                    song: null,
                    kind: null,
                    status: WorkStatus.Todo,
                },
                {
                    name: 'dropped',
                    slot: { episode: 'Hour', on: '2027-07-20' },
                    day: '2027-07-20',
                    song: null,
                    kind: null,
                    status: WorkStatus.Todo,
                },
            ],
        });
        const result = plan(world);
        expect(episodeRows(world, between(result.posts, '2027-07-13', '2027-07-21'))).toEqual([
            '2027-07-13 r:2027-07-13 LSFU - todo -',
            '2027-07-17 r:2027-07-17 DM - todo -',
            '2027-07-19 r:2027-07-19 LSFU - todo -',
            '2027-07-19 e:Hour:2027-07-14  - todo Hour #1',
            '2027-07-20 e:Hour:2027-07-20  - todo Hour #2',
            '2027-07-21 e:Hour:2027-07-21  - todo Hour #3',
        ]);
        expect([result.post(PostKey.parse(`e:${world.series['Hour']?.id() ?? ''}:2027-07-20`))?.outOfPlan]).toEqual([true]);
    });

    it('Y7 Y10 generated rhythm and week posts belong to the rhythm series and show its kind; records keep their stored series', () => {
        const world = buildWorld({
            series: [
                { name: 'Performance', first: null, everyDays: 7, kind: 'performance', featuresSongs: true },
                { name: 'Gear', first: null, everyDays: 7 },
            ],
            rhythmSeries: 'Performance',
            records: [
                {
                    name: 'kept',
                    slot: { rhythm: '2027-07-13' },
                    day: '2027-07-13',
                    song: 'DM',
                    kind: null,
                    status: WorkStatus.Done,
                    series: 'Gear',
                },
                { name: 'none', slot: { rhythm: '2027-07-15' }, day: '2027-07-15', song: 'DM', kind: null, status: WorkStatus.Done },
            ],
        });
        const posts = plan(world).posts;
        const generated = posts.filter(
            (post) => post.record === null && (post.origin === PostOrigin.Rhythm || post.origin === PostOrigin.Week),
        );
        expect(generated.length).toBeGreaterThan(0);
        expect(generated.every((post) => post.seriesId === world.series['Performance']?.id() && post.kind === 'performance')).toBe(true);
        expect(posts.filter((post) => post.origin === PostOrigin.Step).every((post) => post.seriesId === null)).toBe(true);
        expect(episodeRows(world, between(posts, '2027-07-13', '2027-07-15'))).toEqual([
            '2027-07-13 r:2027-07-13 DM - done Gear #1',
            '2027-07-15 r:2027-07-15 DM - done -',
        ]);
    });

    it('Y11 numbers the posts of a series in plan order, past ones included; a skipped one has no number', () => {
        const world = buildWorld({
            series: [weekly],
            records: [
                {
                    name: 'skipped',
                    slot: { episode: 'Hour', on: '2027-07-21' },
                    day: '2027-07-21',
                    song: null,
                    kind: null,
                    status: WorkStatus.Skipped,
                },
                {
                    name: 'added',
                    slot: null,
                    day: '2027-07-22',
                    song: null,
                    kind: null,
                    title: 'Bonus',
                    status: WorkStatus.Todo,
                    series: 'Hour',
                },
            ],
        });
        expect(
            plan(world)
                .posts.filter((post) => post.seriesId !== null)
                .slice(0, 4)
                .map((post) => `${post.day.toString()} ${String(post.episode)}`),
        ).toEqual(['2027-07-14 1', '2027-07-21 null', '2027-07-22 2', '2027-07-28 3']);
    });
});
