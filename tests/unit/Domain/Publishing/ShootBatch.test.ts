import { describe, expect, it } from 'vitest';
import { PostOrigin } from '../../../../src/main/Domain/Publishing/PostOrigin';
import { PublishingPlanner } from '../../../../src/main/Domain/Publishing/PublishingPlanner';
import { ShootBatch } from '../../../../src/main/Domain/Publishing/ShootBatch';
import { VideoProgress } from '../../../../src/main/Domain/Publishing/VideoProgress';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';
import { buildWorld } from '../../../support/PublishingWorld';

const world = buildWorld({ until: '2027-09-26' });
const posts = PublishingPlanner.plan(world.input).posts;
const TODAY = Day.of('2027-07-10');

describe('ShootBatch (V14)', () => {
    it('takes the next open videos not shot yet, from today, in plan order, posting steps included', () => {
        const batch = ShootBatch.next(posts, TODAY, 12);
        expect(batch).toHaveLength(12);
        expect(batch.some((post) => post.origin === PostOrigin.Step)).toBe(true);
        expect(batch.every((post) => !post.day.isBefore(TODAY))).toBe(true);
        const expected = posts.filter((post) => !post.day.isBefore(TODAY)).slice(0, 12);
        expect(batch.map((post) => post.key.toString())).toEqual(expected.map((post) => post.key.toString()));
    });

    it('skips videos already shot or closed', () => {
        const [first, second] = ShootBatch.next(posts, TODAY, 2);
        const marked = posts.map((post) =>
            post === first ? { ...post, progress: VideoProgress.Shot } : post === second ? { ...post, status: WorkStatus.Skipped } : post,
        );
        const keys = ShootBatch.next(marked, TODAY, 3).map((post) => post.key.toString());
        expect(keys).not.toContain(first?.key.toString());
        expect(keys).not.toContain(second?.key.toString());
        expect(keys).toHaveLength(3);
    });

    it('lists the videos a past shoot can hold from its day: posted ones too, never skipped or shot', () => {
        const [posted, skipped, shot] = ShootBatch.next(posts, TODAY, 3);
        const marked = posts.map((post) =>
            post === posted
                ? { ...post, status: WorkStatus.Done }
                : post === skipped
                  ? { ...post, status: WorkStatus.Skipped }
                  : post === shot
                    ? { ...post, progress: VideoProgress.Shot }
                    : post,
        );
        const keys = ShootBatch.from(marked, TODAY, 4).map((post) => post.key.toString());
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
        const batch = ShootBatch.next(posts, TODAY, 8);
        const groups = ShootBatch.bySong(batch);
        expect(groups.reduce((sum, group) => sum + group.count, 0)).toBe(8);
        expect(groups.map((group) => group.songId)).toEqual([...new Set(batch.map((post) => post.songId))]);
    });

    it('Y12 lists a song-less untitled episode under its series’ name', () => {
        const series = buildWorld({ until: '2027-08-01', series: [{ name: 'Hour', first: '2027-07-14', everyDays: 7 }] });
        const batch = ShootBatch.next(PublishingPlanner.plan(series.input).posts, TODAY, 20);
        const groups = ShootBatch.bySong(batch, (id) => (id === series.series['Hour']?.id() ? '1 Hour / 1 Inspiration' : null));
        expect(groups.find((group) => group.songId === null)).toEqual({ songId: null, title: '1 Hour / 1 Inspiration', count: 3 });
    });
});
