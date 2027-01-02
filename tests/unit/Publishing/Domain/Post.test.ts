import { describe, expect, it } from 'vitest';
import { EmptyPost } from '../../../../src/main/Publishing/Domain/Exception/EmptyPost';
import { PostDayOutOfRange } from '../../../../src/main/Publishing/Domain/Exception/PostDayOutOfRange';
import { Post } from '../../../../src/main/Publishing/Domain/Post';
import { PostKey } from '../../../../src/main/Publishing/Domain/PostKey';
import { PostKind } from '../../../../src/main/Publishing/Domain/PostKind';
import { VideoProgress } from '../../../../src/main/Publishing/Domain/VideoProgress';
import { Day } from '../../../../src/main/Shared/Domain/Day';
import type { Id } from '../../../../src/main/Shared/Domain/Id';
import { Instant } from '../../../../src/main/Shared/Domain/Instant';
import { WorkStatus } from '../../../../src/main/Shared/Domain/WorkStatus';

const NOW = Instant.of('2027-07-01T07:00:00Z');
const LATER = Instant.of('2027-07-02T07:00:00Z');
const TODAY = Day.of('2027-07-01');
const SONG = '01J9ZQ3W4X5Y6Z7A8B9C0D0010' as Id<'Song'>;
const OTHER_SONG = '01J9ZQ3W4X5Y6Z7A8B9C0D0011' as Id<'Song'>;
const RELEASE = '01J9ZQ3W4X5Y6Z7A8B9C0D0001' as Id<'Release'>;
const id = (n: number): Id<'Post'> => `01J9ZQ3W4X5Y6Z7A8B9C0E${String(n).padStart(4, '0')}` as Id<'Post'>;
const day = (iso: string): Day => Day.of(iso);

const countdown = (): Post =>
    Post.fromSlot(id(1), PostKey.week(RELEASE, -1, 0), { day: day('2027-07-29'), songId: SONG, kind: PostKind.Countdown }, NOW);

describe('Post shot and cut (V14)', () => {
    it('is shot, then cut; cutting shoots it too, and going back clears only what follows', () => {
        const post = countdown();
        expect(post.progress()).toBe(VideoProgress.Unshot);
        const shot = post.withProgress(VideoProgress.Shot, NOW);
        expect([shot.progress(), shot.shotAt()?.toString(), shot.cutAt()]).toEqual([VideoProgress.Shot, NOW.toString(), null]);
        const cut = shot.withProgress(VideoProgress.Cut, LATER);
        expect([cut.progress(), cut.shotAt()?.toString(), cut.cutAt()?.toString()]).toEqual([
            VideoProgress.Cut,
            NOW.toString(),
            LATER.toString(),
        ]);
        expect(cut.withProgress(VideoProgress.Shot, LATER).shotAt()?.toString()).toBe(NOW.toString());
        expect(cut.withProgress(VideoProgress.Unshot, LATER).progress()).toBe(VideoProgress.Unshot);
        const cutAtOnce = post.withProgress(VideoProgress.Cut, LATER);
        expect([cutAtOnce.shotAt()?.toString(), cutAtOnce.cutAt()?.toString()]).toEqual([LATER.toString(), LATER.toString()]);
        expect(cut.withProgress(VideoProgress.Cut, NOW)).toBe(cut);
    });

    it('V14 a first song keeps an open video shot and cut in its shoot; removing it later does not', () => {
        const SHOOT = '01J9ZQ3W4X5Y6Z7A8B9C0F0001' as Id<'Shoot'>;
        const bare = { songId: null, kind: null, title: 'Take', notes: null };
        const cut = countdown().edited(bare, NOW).shotIn(SHOOT, NOW).withProgress(VideoProgress.Cut, NOW);
        const named = cut.edited({ songId: SONG, kind: null, title: null, notes: null }, LATER);
        expect([named.progress(), named.shotAt(), named.cutAt(), named.shootId()]).toEqual([
            VideoProgress.Cut,
            cut.shotAt(),
            cut.cutAt(),
            SHOOT,
        ]);
        const undone = named.edited(bare, LATER, true, true);
        expect([undone.progress(), undone.shootId()]).toEqual([VideoProgress.Cut, SHOOT]);
        const removed = named.edited(bare, LATER);
        expect([removed.progress(), removed.shootId()]).toEqual([VideoProgress.Unshot, null]);
    });

    it('a new song on an open video makes it not shot again; a posted one keeps its shoot', () => {
        const shot = countdown()
            .shotIn('01J9ZQ3W4X5Y6Z7A8B9C0F0001' as Id<'Shoot'>, NOW)
            .withProgress(VideoProgress.Cut, NOW);
        const same = shot.edited({ songId: SONG, kind: null, title: 'Take 2', notes: null }, LATER);
        expect([same.progress(), same.shootId()]).toEqual([VideoProgress.Cut, shot.shootId()]);
        const other = shot.edited({ songId: OTHER_SONG, kind: null, title: null, notes: null }, LATER);
        expect([other.progress(), other.shotAt(), other.shootId()]).toEqual([VideoProgress.Unshot, null, null]);
        const posted = shot.withStatus(WorkStatus.Done, LATER).edited({ songId: OTHER_SONG, kind: null, title: null, notes: null }, LATER);
        expect([posted.progress(), posted.shootId()]).toEqual([VideoProgress.Cut, shot.shootId()]);
    });
});

describe('Post (V8)', () => {
    it('records a generated post with its planned day, song and kind, then changes status in place', () => {
        const post = countdown();
        expect([post.day().toString(), post.songId(), post.kind(), post.status(), post.isBlank(), post.isAdded()]).toEqual([
            '2027-07-29',
            SONG,
            'countdown',
            'todo',
            false,
            false,
        ]);
        const done = post.withStatus(WorkStatus.Done, LATER);
        expect([done.status(), done.completedAt()?.toString(), done.updatedAt().toString()]).toEqual([
            'done',
            LATER.toString(),
            LATER.toString(),
        ]);
        expect(done.withStatus(WorkStatus.Todo, LATER).completedAt()).toBeNull();
        expect(done.withStatus(WorkStatus.Done, NOW)).toBe(done);
    });

    it('a row the fill made is blank until Louis acts on it, and being shifted keeps it blank', () => {
        const blank = Post.filled(
            id(9),
            PostKey.week(RELEASE, -1, 0),
            { day: day('2027-07-29'), songId: SONG, kind: PostKind.Countdown },
            NOW,
        );
        expect(blank.isBlank()).toBe(true);
        const shifted = blank.shiftedTo(day('2027-07-30'), LATER);
        expect([shifted.isBlank(), shifted.day().toString()]).toEqual([true, '2027-07-30']);
        const refilled = blank.refilled({ day: day('2027-07-31'), songId: OTHER_SONG, kind: null }, LATER);
        expect([refilled.isBlank(), refilled.day().toString(), refilled.songId()]).toEqual([true, '2027-07-31', OTHER_SONG]);
        expect(blank.refilled({ day: blank.day(), songId: SONG, kind: PostKind.Countdown }, LATER)).toBe(blank);
        const touched = [
            blank.movedTo(day('2027-07-28'), TODAY, LATER),
            blank.withStatus(WorkStatus.InProgress, LATER),
            blank.withProgress(VideoProgress.Shot, LATER),
            blank.shotIn('01J9ZQ3W4X5Y6Z7A8B9C0D0099' as Id<'Shoot'>, LATER),
            blank.edited({ songId: SONG, kind: null, title: null, notes: null }, LATER),
            blank.kept(LATER),
        ];
        expect(touched.map((post) => post.isBlank())).toEqual([false, false, false, false, false, false]);
        const tagged = { songId: SONG, kind: null, title: null, notes: null, seriesId: '01J9ZQ3W4X5Y6Z7A8B9C0D0050' as Id<'Series'> };
        expect(blank.edited(tagged, LATER).isBlank()).toBe(false);
    });

    it('moving a post to a day within a year of today changes its day, and never to the same day twice', () => {
        const post = countdown();
        expect(post.movedTo(day('2027-07-28'), TODAY, NOW).day().toString()).toBe('2027-07-28');
        expect(post.movedTo(post.day(), TODAY, NOW)).toBe(post);
    });

    it('edits song, kind, title and notes, and needs a song or a title', () => {
        const edited = countdown().edited({ songId: null, kind: PostKind.Milestone, title: '  First   playlist add ', notes: '  ' }, LATER);
        expect([edited.songId(), edited.kind(), edited.title(), edited.notes()]).toEqual([null, 'milestone', 'First playlist add', null]);
        expect(() => countdown().edited({ songId: null, kind: PostKind.Blooper, title: '   ', notes: null }, LATER)).toThrow(EmptyPost);
    });

    it('adds a post within a year of today, closed ones with completedAt', () => {
        const added = Post.added(
            id(3),
            day('2027-07-10'),
            { songId: null, kind: PostKind.Milestone, title: 'Promo Card', notes: null },
            WorkStatus.Done,
            TODAY,
            NOW,
        );
        expect([added.isAdded(), added.key().toString(), added.completedAt()?.toString()]).toEqual([true, id(3), NOW.toString()]);
        expect(() =>
            Post.added(
                id(4),
                day('2028-07-02'),
                { songId: SONG, kind: PostKind.Blooper, title: null, notes: null },
                WorkStatus.Todo,
                TODAY,
                NOW,
            ),
        ).toThrow(PostDayOutOfRange);
        expect(() => countdown().movedTo(day('2026-06-30'), TODAY, NOW)).toThrow(PostDayOutOfRange);
        expect(() =>
            Post.added(
                id(5),
                day('2027-07-10'),
                { songId: null, kind: PostKind.Blooper, title: null, notes: null },
                WorkStatus.Todo,
                TODAY,
                NOW,
            ),
        ).toThrow(EmptyPost);
    });
});

describe('Post in a series (Y7, Y9)', () => {
    const SERIES = '01J9ZQ3W4X5Y6Z7A8B9C0D0050' as Id<'Series'>;
    const OTHER_SERIES = '01J9ZQ3W4X5Y6Z7A8B9C0D0051' as Id<'Series'>;

    it('a post with neither song nor title is kept when it belongs to a series', () => {
        const post = Post.added(
            id(7),
            TODAY,
            { songId: null, kind: null, title: null, notes: null, seriesId: SERIES },
            WorkStatus.Todo,
            TODAY,
            NOW,
        );
        expect([post.seriesId(), post.songId(), post.title()]).toEqual([SERIES, null, null]);
        expect(() => post.edited({ songId: null, kind: null, title: null, notes: null, seriesId: null }, LATER)).toThrow(EmptyPost);
        expect(countdown().edited({ songId: SONG, kind: null, title: null, notes: null, seriesId: OTHER_SERIES }, LATER).seriesId()).toBe(
            OTHER_SERIES,
        );
    });

    it('an episode can get another series, which keeps its slot key', () => {
        const episode = Post.fromSlot(
            id(8),
            PostKey.episode(SERIES, TODAY),
            { day: TODAY, songId: null, kind: null, seriesId: SERIES },
            NOW,
        );
        const other = episode.edited({ songId: null, kind: null, title: null, notes: null, seriesId: OTHER_SERIES }, LATER);
        expect([other.seriesId(), other.key().seriesId(), other.isBlank()]).toEqual([OTHER_SERIES, SERIES, false]);
        expect(episode.edited({ songId: SONG, kind: null, title: null, notes: null }, LATER).seriesId()).toBe(SERIES);
    });

    it('another series on an open shot video makes it not shot and takes it out of its shoot; a posted one keeps it (V14)', () => {
        const shot = countdown().shotIn('01J9ZQ3W4X5Y6Z7A8B9C0F0001' as Id<'Shoot'>, NOW);
        const video = { songId: SONG, kind: null, title: null, notes: null, seriesId: OTHER_SERIES };
        const open = shot.edited(video, LATER);
        expect([open.progress(), open.shootId()]).toEqual([VideoProgress.Unshot, null]);
        const posted = shot.withStatus(WorkStatus.Done, LATER).edited(video, LATER);
        expect([posted.progress(), posted.shootId()]).toEqual([VideoProgress.Shot, shot.shootId()]);
    });

    it('Y3 a replaced episode is history for the series of its slot and for its new one, a blank one for neither', () => {
        const slot = PostKey.episode(SERIES, TODAY);
        const planned = { day: TODAY, songId: null, kind: null, seriesId: SERIES };
        const blank = Post.filled(id(9), slot, planned, NOW);
        const replaced = blank.edited({ songId: null, kind: null, title: null, notes: null, seriesId: OTHER_SERIES }, LATER);
        expect([blank.isHistoryOf(SERIES), replaced.isHistoryOf(SERIES), replaced.isHistoryOf(OTHER_SERIES)]).toEqual([false, true, true]);
    });
});
