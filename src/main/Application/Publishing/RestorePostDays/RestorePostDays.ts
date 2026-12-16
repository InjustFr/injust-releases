import type { PostKey } from '../../../Domain/Publishing/PostKey';
import type { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';
import type { DayOfPost } from '../PostShifts';

export interface RestorePostDays {
    readonly days: readonly DayOfPost[];
    readonly remove: PostKey | null;
    readonly series: { readonly id: Id<'Series'>; readonly firstOn: Day | null } | null;
}
