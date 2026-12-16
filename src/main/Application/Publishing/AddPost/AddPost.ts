import type { DayOfPost } from '../PostShifts';
import type { PostKind } from '../../../Domain/Publishing/PostKind';
import type { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';
import type { WorkStatus } from '../../../Domain/Shared/WorkStatus';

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
