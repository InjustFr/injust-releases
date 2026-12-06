import type { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import { WorkStatus, WorkStatuses } from '../Shared/WorkStatus';
import type { PlannedPost } from './PlannedPost';
import { VideoProgress } from './VideoProgress';

export interface ShootGroup {
    readonly songId: Id<'Song'> | null;
    readonly title: string | null;
    count: number;
}

export const ShootBatch = {
    next(posts: readonly PlannedPost[], today: Day, size: number): PlannedPost[] {
        return posts
            .filter((post) => WorkStatuses.isOpen(post.status) && !post.day.isBefore(today) && post.progress === VideoProgress.Unshot)
            .slice(0, size);
    },

    from(posts: readonly PlannedPost[], day: Day, limit: number): PlannedPost[] {
        return posts
            .filter((post) => post.status !== WorkStatus.Skipped && !post.day.isBefore(day) && post.progress === VideoProgress.Unshot)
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
