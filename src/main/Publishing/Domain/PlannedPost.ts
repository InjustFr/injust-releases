import type { Release } from '../../Catalog/Domain/Release';
import type { PlanStep } from '../../Planning/Domain/PlanStep';
import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import { WorkStatuses, type WorkStatus } from '../../Shared/Domain/WorkStatus';
import type { Post } from './Post';
import type { PostKey } from './PostKey';
import type { PostKind } from './PostKind';
import type { VideoProgress } from './VideoProgress';
import { PostOrigin } from './PostOrigin';
import type { WeekMoment } from './WeekMoment';

export interface PlannedPost {
    readonly key: PostKey;
    readonly origin: PostOrigin;
    readonly day: Day;
    readonly moment: WeekMoment | null;
    readonly songId: Id<'Song'> | null;
    readonly kind: PostKind | null;
    readonly title: string | null;
    readonly notes: string | null;
    readonly release: Release | null;
    readonly step: PlanStep | null;
    readonly status: WorkStatus;
    readonly completedAt: Instant | null;
    readonly progress: VideoProgress;
    readonly record: Post | null;
    readonly inReleaseWeekOf: Release | null;
    readonly clipIds: readonly Id<'FileLink'>[];
    readonly stockLeft: number | null;
    readonly seriesId: Id<'Series'> | null;
    readonly episode: number | null;
}

export const PlannedPosts = {
    isMissed(post: PlannedPost, today: Day): boolean {
        return post.origin !== PostOrigin.Step && WorkStatuses.isOpen(post.status) && post.day.isBefore(today);
    },

    isLate(post: PlannedPost, today: Day): boolean {
        if (post.origin !== PostOrigin.Step || post.step === null || !WorkStatuses.isOpen(post.status)) {
            return false;
        }
        return post.step.deadline(post.release?.releaseOn() ?? null)?.isBefore(today) === true;
    },
};
