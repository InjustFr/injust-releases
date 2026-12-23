import { describe, expect, it } from 'vitest';
import { ShootMixesSeries } from '../../../../src/main/Domain/Publishing/Exception/ShootMixesSeries';
import { PostOrigin } from '../../../../src/main/Domain/Publishing/PostOrigin';
import { Shoot } from '../../../../src/main/Domain/Publishing/Shoot';
import { ShootBatch } from '../../../../src/main/Domain/Publishing/ShootBatch';
import { VideoProgress } from '../../../../src/main/Domain/Publishing/VideoProgress';
import { newId } from '../../../../src/main/Domain/Shared/Id';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';
import { filledPlan } from '../../../support/PublishingWorld';

const posts = filledPlan({ until: '2027-09-26' }).plan.posts.map((post) => ({ ...post, seriesId: null }));
const next = (all: typeof posts, size: number) => ShootBatch.next(all, TODAY, () => size)[0] ?? [];
const TODAY = Day.of('2027-07-10');

describe('ShootBatch (V14)', () => {
    it('takes the next open videos not shot yet, from today, in plan order, posting steps included', () => {
        const batch = next(posts, 12);
        expect(batch).toHaveLength(12);
        expect(batch.some((post) => post.origin === PostOrigin.Step)).toBe(true);
        expect(batch.every((post) => !post.day.isBefore(TODAY))).toBe(true);
        const expected = posts.filter((post) => !post.day.isBefore(TODAY)).slice(0, 12);
        expect(batch.map((post) => post.key.toString())).toEqual(expected.map((post) => post.key.toString()));
    });

    it('skips videos already shot or closed', () => {
        const [first, second] = next(posts, 2);
        const marked = posts.map((post) =>
            post === first ? { ...post, progress: VideoProgress.Shot } : post === second ? { ...post, status: WorkStatus.Skipped } : post,
        );
        const keys = next(marked, 3).map((post) => post.key.toString());
        expect(keys).not.toContain(first?.key.toString());
        expect(keys).not.toContain(second?.key.toString());
        expect(keys).toHaveLength(3);
    });

    it('lists the videos a past shoot can hold from its day: posted ones too, never skipped or shot', () => {
        const [posted, skipped, shot] = next(posts, 3);
        const marked = posts.map((post) =>
            post === posted
                ? { ...post, status: WorkStatus.Done }
                : post === skipped
                  ? { ...post, status: WorkStatus.Skipped }
                  : post === shot
                    ? { ...post, progress: VideoProgress.Shot }
                    : post,
        );
        const keys = ShootBatch.from(marked, TODAY, null, 4).map((post) => post.key.toString());
        expect(keys[0]).toBe(posted?.key.toString());
        expect(keys).not.toContain(skipped?.key.toString());
        expect(keys).not.toContain(shot?.key.toString());
        expect(keys).toEqual(
            marked
                .filter((post) => !post.day.isBefore(TODAY) && post.status !== WorkStatus.Skipped && post.progress === VideoProgress.Unshot)
                .slice(0, 4)
                .map((post) => post.key.toString()),
        );
    });

    it('counts the videos of the batch by song, in the order they first go out', () => {
        const batch = next(posts, 8);
        const groups = ShootBatch.bySong(batch);
        expect(groups.reduce((sum, group) => sum + group.count, 0)).toBe(8);
        expect(groups.map((group) => group.songId)).toEqual([...new Set(batch.map((post) => post.songId))]);
    });

    it('Y12 lists a song-less untitled episode under its series’ name', () => {
        const { world, plan } = filledPlan({ until: '2027-08-01', series: [{ name: 'Hour', first: '2027-07-14', everyDays: 7 }] });
        const batch = ShootBatch.next(plan.posts, TODAY, () => 20).flat();
        const groups = ShootBatch.bySong(batch, (id) => (id === world.series['Hour']?.id() ? '1 Hour / 1 Inspiration' : null));
        expect(groups.find((group) => group.songId === null)).toEqual({ songId: null, title: '1 Hour / 1 Inspiration', count: 3 });
    });

    it('makes one batch per series, each of its own size, the videos without a series apart, listed by first day', () => {
        const { world, plan } = filledPlan({ until: '2027-09-26', series: [{ name: 'Hour', first: '2027-07-14', everyDays: 7 }] });
        const hour = world.series['Hour']?.id() ?? null;
        const batches = ShootBatch.next(plan.posts, TODAY, (seriesId) => (seriesId === hour ? 1 : 20));
        for (const batch of batches) {
            expect(new Set(batch.map((post) => post.seriesId)).size).toBe(1);
            expect(batch.length).toBeLessThanOrEqual(batch[0]?.seriesId === hour ? 1 : 20);
        }
        expect(batches.find((batch) => batch[0]?.seriesId === hour)).toHaveLength(1);
        expect(batches.some((batch) => batch[0]?.seriesId === null)).toBe(true);
        const firstDays = batches.map((batch) => batch[0]?.day.toString() ?? '');
        expect(firstDays).toEqual([...firstDays].sort());
        expect(ShootBatch.from(plan.posts, TODAY, hour, 60).every((post) => post.seriesId === hour)).toBe(true);
    });

    it('a shoot holds the videos of one series, or of none', () => {
        const id = newId<'Series'>();
        expect([Shoot.seriesOf([id, id]), Shoot.seriesOf([null, null])]).toEqual([id, null]);
        expect(() => Shoot.seriesOf([id, null])).toThrow(ShootMixesSeries);
        expect(() => Shoot.seriesOf([id, newId<'Series'>()])).toThrow(ShootMixesSeries);
    });
});
