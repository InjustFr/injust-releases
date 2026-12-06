import { describe, expect, it } from 'vitest';
import { EmptyPost } from '../../../../src/main/Domain/Publishing/Exception/EmptyPost';
import { EpisodeSeriesFixed } from '../../../../src/main/Domain/Publishing/Exception/EpisodeSeriesFixed';
import { PostDayOutOfRange } from '../../../../src/main/Domain/Publishing/Exception/PostDayOutOfRange';
import { Post } from '../../../../src/main/Domain/Publishing/Post';
import { PostKey } from '../../../../src/main/Domain/Publishing/PostKey';
import { PostKind } from '../../../../src/main/Domain/Publishing/PostKind';
import { VideoProgress } from '../../../../src/main/Domain/Publishing/VideoProgress';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import type { Id } from '../../../../src/main/Domain/Shared/Id';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';
import { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';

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
        expect([post.day().toString(), post.songId(), post.kind(), post.status(), post.isMoved(), post.isAdded()]).toEqual([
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

    it('a done or skipped release-week post stays on its day; an open one follows its slot', () => {
        const post = countdown();
        expect(post.staysOnItsDay()).toBe(false);
        expect(post.onSlotDay(day('2027-08-05')).day().toString()).toBe('2027-08-05');
        const done = post.withStatus(WorkStatus.Skipped, NOW);
        expect(done.staysOnItsDay()).toBe(true);
        const moved = post.movedTo(day('2027-07-28'), day('2027-07-29'), TODAY, NOW);
        expect([moved.isMoved(), moved.onSlotDay(day('2027-08-05')).day().toString()]).toEqual([true, '2027-07-28']);
    });

    it('moving a slot record onto its own slot day is not a move; moving an added post never is', () => {
        const post = countdown();
        expect(post.movedTo(day('2027-07-29'), day('2027-07-29'), TODAY, NOW).isMoved()).toBe(false);
        expect(post.movedTo(day('2027-07-28'), null, TODAY, NOW).isMoved()).toBe(true);
        const added = Post.added(
            id(2),
            day('2027-07-10'),
            { songId: SONG, kind: PostKind.Milestone, title: null, notes: null },
            WorkStatus.Todo,
            TODAY,
            NOW,
        );
        expect(added.movedTo(day('2027-07-12'), null, TODAY, NOW).isMoved()).toBe(false);
    });

    it('saving a record on the day it already has leaves it moved or not as it was', () => {
        const kept = countdown();
        expect(kept.movedTo(kept.day(), day('2027-08-05'), TODAY, NOW).isMoved()).toBe(false);
        expect(kept.movedTo(kept.day(), null, TODAY, NOW).isMoved()).toBe(false);
        const moved = kept.movedTo(day('2027-07-28'), day('2027-07-29'), TODAY, NOW);
        expect(moved.movedTo(day('2027-07-28'), day('2027-07-29'), TODAY, NOW).isMoved()).toBe(true);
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
        expect(() => countdown().movedTo(day('2026-06-30'), null, TODAY, NOW)).toThrow(PostDayOutOfRange);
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

    it('an episode slot keeps the series of its cadence', () => {
        const episode = Post.fromSlot(
            id(8),
            PostKey.episode(SERIES, TODAY),
            { day: TODAY, songId: null, kind: null, seriesId: SERIES },
            NOW,
        );
        expect(episode.seriesId()).toBe(SERIES);
        expect(() => episode.edited({ songId: SONG, kind: null, title: null, notes: null, seriesId: null }, LATER)).toThrow(
            EpisodeSeriesFixed,
        );
        expect(() => episode.inSeries(OTHER_SERIES, LATER)).toThrow(EpisodeSeriesFixed);
        expect(episode.edited({ songId: SONG, kind: null, title: null, notes: null }, LATER).seriesId()).toBe(SERIES);
    });
});
