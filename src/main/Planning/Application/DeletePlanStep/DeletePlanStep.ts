import type { Id } from '../../../Shared/Domain/Id';

export interface DeletePlanStep {
    readonly stepId: Id<'PlanStep'>;
}
