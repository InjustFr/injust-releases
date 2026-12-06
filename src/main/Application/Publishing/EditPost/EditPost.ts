import type { PostKey } from '../../../Domain/Publishing/PostKey';
import type { PostKind } from '../../../Domain/Publishing/PostKind';
import type { VideoProgress } from '../../../Domain/Publishing/VideoProgress';
import type { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';
import type { WorkStatus } from '../../../Domain/Shared/WorkStatus';

export interface EditPost {
    readonly key: PostKey;
    readonly songId: Id<'Song'> | null;
    readonly kind: PostKind | null;
    readonly title: string | null;
    readonly notes: string | null;
    readonly day: Day | null;
    readonly status: WorkStatus | null;
    readonly progress: VideoProgress | null;
    readonly seriesId?: Id<'Series'> | null;
}
