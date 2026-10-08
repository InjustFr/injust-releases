import type { Id } from '../../../Domain/Shared/Id';

export interface DeletePlanStep {
    readonly stepId: Id<'PlanStep'>;
}
