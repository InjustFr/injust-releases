import type { CatchUpStatus } from '../../Domain/Plan';
import type { Id } from '../../../Shared/Domain/Id';

export interface CatchUpPlan {
    readonly releaseId: Id<'Release'>;
    readonly status: CatchUpStatus;
}
