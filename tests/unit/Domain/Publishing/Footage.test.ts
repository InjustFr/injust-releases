import { describe, expect, it } from 'vitest';
import type { Release } from '../../../../src/main/Domain/Catalog/Release';
import type { Plan } from '../../../../src/main/Domain/Planning/Plan';
import { StepKey } from '../../../../src/main/Domain/Planning/Template/StepKey';
import { Footage } from '../../../../src/main/Domain/Publishing/Footage';
import { FootageSource } from '../../../../src/main/Domain/Publishing/FootageSource';
import { PostKind } from '../../../../src/main/Domain/Publishing/PostKind';
import { StepPosts } from '../../../../src/main/Domain/Publishing/StepPosts';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';
import { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';
import { newRelease, planOf, stepOf, withStep } from '../../../support/ReleaseFixtures';
import { newSong } from '../../../support/SongFixtures';

const day = (iso: string): Day => Day.of(iso);
const song = newSong('Paper Saints');
const release = newRelease('Paper Saints', 'single', '2027-08-27');
release.addTrack(song, Instant.of('2027-01-01T00:00:00Z'));

const footage = (plan: Plan, today = '2027-07-01', releases: Release[] = [release]): Footage =>
    new Footage(() => releases.map((candidate) => ({ release: candidate, plan })), day(today), 'UTC');

describe('Footage (V7)', () => {
    it('studio, screen, photo, the artwork and the day are always available', () => {
        const none = footage(planOf(release));
        for (const source of [FootageSource.Studio, FootageSource.Screen, FootageSource.Photo, FootageSource.Art, FootageSource.Day]) {
            expect(none.available(source, song.id(), day('2027-01-01'))).toBe(true);
        }
    });

    it('a planned video shoot counts a week after its deadline while it is not late', () => {
        const plan = planOf(release);
        expect(footage(plan).available(FootageSource.VideoShoot, song.id(), day('2027-07-29'))).toBe(false);
        expect(footage(plan).available(FootageSource.VideoShoot, song.id(), day('2027-07-30'))).toBe(true);
        expect(footage(plan).reliesOn(PostKind.MoodBroll, song.id(), day('2027-07-30'))).toEqual({
            source: FootageSource.VideoShoot,
            from: day('2027-07-30'),
        });
        expect(footage(plan, '2027-07-24').available(FootageSource.VideoShoot, song.id(), day('2027-08-10'))).toBe(false);
    });

    it('a done shoot counts from the day it was done; a skipped one never does', () => {
        const done = withStep(planOf(release), StepKey.VideoShoot, {
            status: WorkStatus.Done,
            completedAt: Instant.of('2027-07-10T09:00:00Z'),
        });
        expect(footage(done).available(FootageSource.VideoShoot, song.id(), day('2027-07-09'))).toBe(false);
        expect(footage(done).available(FootageSource.VideoShoot, song.id(), day('2027-07-10'))).toBe(true);
        expect(footage(done).reliesOn(PostKind.MoodBroll, song.id(), day('2027-07-10'))).toBeNull();
        const skipped = withStep(planOf(release), StepKey.VideoShoot, {
            status: WorkStatus.Skipped,
            completedAt: Instant.of('2027-07-10T09:00:00Z'),
        });
        expect(footage(skipped).available(FootageSource.VideoShoot, song.id(), day('2027-09-01'))).toBe(false);
    });

    it('counts as available when no planned release of the song has that step', () => {
        expect(footage(planOf(release), '2027-07-01', []).available(FootageSource.PostReleaseShoot, song.id(), day('2027-07-01'))).toBe(
            true,
        );
    });

    it('a pre-save call needs a release not yet out whose pre-save is done or due', () => {
        const done = withStep(planOf(release), StepKey.VideoShoot, {
            status: WorkStatus.Done,
            completedAt: Instant.of('2027-07-01T09:00:00Z'),
        });
        expect(footage(done).kindAvailable(PostKind.PresavePush, song.id(), day('2027-08-05'))).toBe(false);
        expect(footage(done).kindAvailable(PostKind.PresavePush, song.id(), day('2027-08-06'))).toBe(true);
        expect(footage(done).kindAvailable(PostKind.PresavePush, song.id(), day('2027-08-27'))).toBe(false);
    });
});

describe('StepPosts (V5, P15)', () => {
    it('makes the four posting steps posts with their kind, on their deadline', () => {
        const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
        ep.addTrack(song, Instant.of('2027-01-01T00:00:00Z'));
        expect(StepPosts.postsOf(ep, planOf(ep), 'UTC').map((post) => [post.step.key(), post.kind, post.day.toString()])).toEqual([
            [StepKey.CoverReveal, 'cover_reveal', '2027-08-20'],
            [StepKey.TracklistReveal, 'tracklist_montage', '2027-09-03'],
            [StepKey.SnippetPosted, 'teaser_snippet', '2027-09-10'],
            [StepKey.VideoPosted, 'performance', '2027-09-24'],
        ]);
    });

    it('needs a track and a deadline; a pinned step without D still has a day', () => {
        const empty = newRelease('Empty', 'single', '2027-08-27');
        expect(StepPosts.postsOf(empty, planOf(empty), 'UTC')).toEqual([]);
        const undated = newRelease('Undated', 'single');
        undated.addTrack(song, Instant.of('2027-01-01T00:00:00Z'));
        expect(StepPosts.postsOf(undated, planOf(undated), 'UTC')).toEqual([]);
        const pinned = withStep(planOf(undated), StepKey.SnippetPosted, { pinnedOn: day('2027-09-10') });
        expect(StepPosts.postsOf(undated, pinned, 'UTC').map((post) => post.day.toString())).toEqual(['2027-09-10']);
    });

    it('a step done before its deadline counts on the day it was done; done late or on time, on its deadline', () => {
        const early = withStep(planOf(release), StepKey.SnippetPosted, {
            status: WorkStatus.Done,
            completedAt: Instant.of('2027-08-15T22:30:00Z'),
        });
        expect(StepPosts.dayOf(stepOf(early, StepKey.SnippetPosted), release.releaseOn(), 'Europe/Paris')?.toString()).toBe('2027-08-16');
        const late = withStep(planOf(release), StepKey.SnippetPosted, {
            status: WorkStatus.Done,
            completedAt: Instant.of('2027-08-25T10:00:00Z'),
        });
        expect(
            StepPosts.postsOf(release, late, 'UTC')
                .find((post) => post.kind === PostKind.TeaserSnippet)
                ?.day.toString(),
        ).toBe('2027-08-20');
    });
});
