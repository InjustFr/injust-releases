import type { Id } from '../../../Domain/Shared/Id';
import type { WorkStatus } from '../../../Domain/Shared/WorkStatus';

export interface SetStepStatus {
    readonly stepId: Id<'PlanStep'>;
    readonly status: WorkStatus;
}
