import type { PostKey } from '../../Domain/PostKey';
import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';
import type { DayOfPost } from '../PostShifts';

export interface RestorePostDays {
    readonly days: readonly DayOfPost[];
    readonly remove: PostKey | null;
    readonly series: { readonly id: Id<'Series'>; readonly firstOn: Day | null } | null;
}
