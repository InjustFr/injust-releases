import type { Id } from '../../../Shared/Domain/Id';
import type { WorkStatus } from '../../../Shared/Domain/WorkStatus';

export interface SetStepStatus {
    readonly stepId: Id<'PlanStep'>;
    readonly status: WorkStatus;
}
