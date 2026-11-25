import { describe, expect, it } from 'vitest';
import type { Release } from '../../../../src/main/Domain/Catalog/Release';
import { Plan } from '../../../../src/main/Domain/Planning/Plan';
import { PostPlatforms } from '../../../../src/main/Domain/Preferences/PostPlatforms';
import { PublishingSettings } from '../../../../src/main/Domain/Preferences/PublishingSettings';
import { ReleaseWeek } from '../../../../src/main/Domain/Publishing/ReleaseWeek';
import { RhythmGrid } from '../../../../src/main/Domain/Publishing/RhythmGrid';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';
import type { Song } from '../../../../src/main/Domain/Studio/Song';
import { newRelease, planOf } from '../../../support/ReleaseFixtures';
import { newSong } from '../../../support/SongFixtures';

const every = (n: number): PublishingSettings => PublishingSettings.of(n, 1, 3, 1, PostPlatforms.defaults(), 20);

const settings = (before: number, day: number, after: number): PublishingSettings =>
    PublishingSettings.of(2, before, day, after, PostPlatforms.defaults(), 20);

const [songA, songB, songC, songD] = [newSong('A'), newSong('B'), newSong('C'), newSong('D')] as const;
const songs: readonly Song[] = [songA, songB, songC, songD];
const name = new Map(songs.map((song) => [song.id(), song.title()]));

function release(type: 'single' | 'ep', on: string | null, tracks: readonly Song[], created = 0): Release {
    const made = newRelease(`R ${type} ${on ?? ''}`, type, on, Instant.ofEpochMs(1_800_000_000_000 + created));
    for (const song of tracks) {
        made.addTrack(song, Instant.ofEpochMs(1_800_000_000_000));
    }
    return made;
}

const table = (target: Release, count: PublishingSettings, others: readonly Release[] = []): string[] =>
    ReleaseWeek.postsOf(target, ReleaseWeek.newSongs(target, [target, ...others]), count).map(
        (post) => `${String(post.offset)}:${String(post.n)} ${post.moment} ${name.get(post.songId) ?? ''}`,
    );

describe('ReleaseWeek (V4)', () => {
    it('plans a single with its focus song everywhere', () => {
        const target = release('single', '2027-07-30', [songA]);
        expect(table(target, settings(1, 3, 1))).toEqual([
            '-1:0 eve A',
            '0:0 morning A',
            '0:1 midday A',
            '0:2 evening A',
            '1:0 day_after A',
        ]);
        expect(table(target, settings(2, 2, 2))).toEqual([
            '-1:0 eve A',
            '-1:1 eve A',
            '0:0 morning A',
            '0:2 evening A',
            '1:0 day_after A',
            '1:1 day_after A',
        ]);
        expect(table(target, settings(0, 1, 0))).toEqual(['0:0 morning A']);
        expect(table(target, settings(0, 0, 0))).toEqual([]);
    });

    it('plans an EP with its new songs in tracklist order, skipping songs out before D', () => {
        const lead = release('single', '2027-07-30', [songA]);
        const target = release('ep', '2027-09-17', songs);
        expect(ReleaseWeek.newSongs(target, [lead, target]).map((id) => name.get(id))).toEqual(['B', 'C', 'D']);
        expect(table(target, settings(3, 3, 3), [lead])).toEqual([
            '-1:0 eve B',
            '-1:1 eve C',
            '-1:2 eve D',
            '0:0 morning B',
            '0:1 midday B',
            '0:2 evening C',
            '1:0 day_after D',
            '1:1 day_after B',
            '1:2 day_after C',
        ]);
    });

    it('uses every track when none is new', () => {
        const first = release('single', '2027-07-30', [songA]);
        const again = release('single', '2027-09-17', [songA]);
        expect(ReleaseWeek.newSongs(again, [first, again]).map((id) => name.get(id))).toEqual(['A']);
    });

    it('keeps at most 3 release-week posts a day: the release out that day first, then the later D, then the first created', () => {
        const a = release('single', '2027-09-03', [songA], 1);
        const b = release('single', '2027-09-04', [songB], 2);
        const c = release('single', '2027-09-04', [songC], 3);
        const posts = [a, b, c].flatMap((target) =>
            ReleaseWeek.postsOf(target, ReleaseWeek.newSongs(target, [a, b, c]), settings(1, 3, 1)),
        );
        const kept = ReleaseWeek.kept(posts).filter((post) => post.day.equals(Day.of('2027-09-04')));
        expect(kept.map((post) => `${name.get(post.songId) ?? ''} ${post.moment}`)).toEqual(['B morning', 'B midday', 'B evening']);
        const eve = ReleaseWeek.kept(posts).filter((post) => post.day.equals(Day.of('2027-09-03')));
        expect(eve.map((post) => `${name.get(post.songId) ?? ''} ${post.moment}`)).toEqual(['A morning', 'A midday', 'A evening']);
    });

    it('has no release week without tracks, without D, with an empty plan or with 0 / 0 / 0', () => {
        const target = release('single', '2027-07-30', [songA]);
        expect(ReleaseWeek.hasWeek(target, planOf(target), settings(1, 3, 1))).toBe(true);
        expect(ReleaseWeek.hasWeek(target, Plan.empty(target.id()), settings(1, 3, 1))).toBe(false);
        expect(ReleaseWeek.hasWeek(target, planOf(target), settings(0, 0, 0))).toBe(false);
        const empty = release('single', '2027-07-30', []);
        expect(ReleaseWeek.hasWeek(empty, planOf(empty), settings(1, 3, 1))).toBe(false);
        const undated = release('single', null, [songA]);
        expect(ReleaseWeek.hasWeek(undated, planOf(undated), settings(1, 3, 1))).toBe(false);
        expect(ReleaseWeek.quietDays(target, settings(1, 3, 1)).map(String)).toEqual(['2027-07-29', '2027-07-30', '2027-07-31']);
        expect(ReleaseWeek.quietDays(target, settings(0, 2, 0)).map(String)).toEqual(['2027-07-30']);
    });
});

describe('RhythmGrid (V3, V5)', () => {
    it('puts a rhythm day on every day whose day number is a multiple of N, outside quiet days', () => {
        const from = Day.of('2027-07-01');
        for (let n = 1; n <= 7; n += 1) {
            const days = RhythmGrid.days(from, from.plus(27), every(n), new Set());
            expect(days.every((day) => day.epochDays() % n === 0)).toBe(true);
            expect(days.length, String(n)).toBeGreaterThanOrEqual(Math.floor(28 / n));
        }
        expect(RhythmGrid.days(from, from.plus(27), every(2), new Set())).toHaveLength(14);
        expect(RhythmGrid.days(from, from.plus(27), every(1), new Set())).toHaveLength(28);
        expect(RhythmGrid.days(from, from.plus(3), every(2), new Set([from.epochDays()])).map(String)).toEqual(['2027-07-03']);
    });

    it('keeps the earlier rhythm before the day N changed and starts the new one on that day', () => {
        const changed = every(2).changedOn(Day.of('2027-07-04'), every(3));
        expect(RhythmGrid.days(Day.of('2027-06-28'), Day.of('2027-07-13'), changed, new Set()).map(String)).toEqual([
            '2027-06-29',
            '2027-07-01',
            '2027-07-03',
            '2027-07-04',
            '2027-07-07',
            '2027-07-10',
            '2027-07-13',
        ]);
        expect([changed.everyOn(Day.of('2027-07-03')), changed.everyOn(Day.of('2027-07-04'))]).toEqual([2, 3]);
    });

    it('lets each posting step take the first rhythm day within N days from its day, or the next one without a closed record', () => {
        const grid = RhythmGrid.days(Day.of('2027-07-01'), Day.of('2027-07-31'), every(2), new Set());
        const absorbed = (absorbers: { day: string; position: number; id: string }[], closed: string[] = []): string[] =>
            [
                ...RhythmGrid.absorbed(
                    grid,
                    absorbers.map((absorber) => ({ ...absorber, day: Day.of(absorber.day) })),
                    every(2),
                    (day) => closed.includes(day.toString()),
                ),
            ]
                .sort((a, b) => a - b)
                .map((epoch) => Day.of('1970-01-01').plus(epoch).toString());
        expect(absorbed([{ day: '2027-07-09', position: 17, id: 'a' }])).toEqual(['2027-07-09']);
        expect(absorbed([{ day: '2027-07-10', position: 17, id: 'a' }])).toEqual(['2027-07-11']);
        expect(
            absorbed([
                { day: '2027-07-09', position: 17, id: 'a' },
                { day: '2027-07-09', position: 19, id: 'b' },
            ]),
        ).toEqual(['2027-07-09']);
        expect(absorbed([{ day: '2027-07-10', position: 17, id: 'a' }], ['2027-07-11'])).toEqual(['2027-07-13']);
        expect(absorbed([{ day: '2027-07-10', position: 17, id: 'a' }], ['2027-07-11', '2027-07-13'])).toEqual(['2027-07-15']);
        expect(
            absorbed(
                [
                    { day: '2027-07-10', position: 17, id: 'a' },
                    { day: '2027-07-12', position: 17, id: 'b' },
                ],
                ['2027-07-11'],
            ),
        ).toEqual(['2027-07-13']);
    });
});
