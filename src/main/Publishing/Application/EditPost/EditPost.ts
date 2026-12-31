import type { PostKey } from '../../Domain/PostKey';
import type { PostKind } from '../../Domain/PostKind';
import type { VideoProgress } from '../../Domain/VideoProgress';
import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';
import type { WorkStatus } from '../../../Shared/Domain/WorkStatus';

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
