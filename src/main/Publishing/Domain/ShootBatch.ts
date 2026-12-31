import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import { WorkStatus, WorkStatuses } from '../../Shared/Domain/WorkStatus';
import type { PlannedPost } from './PlannedPost';
import { VideoProgress } from './VideoProgress';

export interface ShootGroup {
    readonly songId: Id<'Song'> | null;
    readonly title: string | null;
    count: number;
}

export const ShootBatch = {
    next(posts: readonly PlannedPost[], today: Day, sizeOf: (seriesId: Id<'Series'> | null) => number): PlannedPost[][] {
        const batches = new Map<Id<'Series'> | null, PlannedPost[]>();
        for (const post of posts) {
            if (!WorkStatuses.isOpen(post.status) || post.day.isBefore(today) || post.progress !== VideoProgress.Unshot) {
                continue;
            }
            const batch = batches.get(post.seriesId);
            if (batch === undefined) {
                batches.set(post.seriesId, [post]);
            } else if (batch.length < sizeOf(post.seriesId)) {
                batch.push(post);
            }
        }
        return [...batches.values()];
    },

    from(posts: readonly PlannedPost[], day: Day, seriesId: Id<'Series'> | null, limit: number): PlannedPost[] {
        return posts
            .filter(
                (post) =>
                    post.seriesId === seriesId &&
                    post.status !== WorkStatus.Skipped &&
                    !post.day.isBefore(day) &&
                    post.progress === VideoProgress.Unshot,
            )
            .slice(0, limit);
    },

    bySong(batch: readonly PlannedPost[], seriesName: (seriesId: Id<'Series'>) => string | null = () => null): ShootGroup[] {
        const groups: ShootGroup[] = [];
        for (const post of batch) {
            const title = post.songId === null ? (post.title ?? (post.seriesId === null ? null : seriesName(post.seriesId))) : null;
            const group = groups.find((candidate) => candidate.songId === post.songId && candidate.title === title);
            if (group === undefined) {
                groups.push({ songId: post.songId, title, count: 1 });
            } else {
                group.count += 1;
            }
        }
        return groups;
    },

    shotWith(posts: readonly PlannedPost[], post: PlannedPost): PlannedPost[] {
        const shootId = post.record?.shootId() ?? null;
        if (shootId !== null) {
            return posts.filter((other) => other.record?.shootId() === shootId);
        }
        const at = post.record?.shotAt() ?? null;
        return at === null ? [] : posts.filter((other) => other.record?.shootId() === null && other.record.shotAt()?.equals(at) === true);
    },
};
