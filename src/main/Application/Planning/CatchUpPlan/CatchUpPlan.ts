import type { CatchUpStatus } from '../../../Domain/Planning/Plan';
import type { Id } from '../../../Domain/Shared/Id';

export interface CatchUpPlan {
    readonly releaseId: Id<'Release'>;
    readonly status: CatchUpStatus;
}
