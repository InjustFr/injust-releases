import type { DayOfPost } from '../PostShifts';
import type { PostKind } from '../../Domain/PostKind';
import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';
import type { WorkStatus } from '../../../Shared/Domain/WorkStatus';

export interface AddPost {
    readonly day: Day;
    readonly songId: Id<'Song'> | null;
    readonly kind: PostKind | null;
    readonly title: string | null;
    readonly notes: string | null;
    readonly status: WorkStatus;
    readonly clipIds: readonly Id<'FileLink'>[];
    readonly seriesId: Id<'Series'> | null;
    readonly days?: readonly DayOfPost[];
}
