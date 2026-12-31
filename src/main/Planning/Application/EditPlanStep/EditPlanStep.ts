import type { Id } from '../../../Shared/Domain/Id';

export interface EditPlanStep {
    readonly stepId: Id<'PlanStep'>;
    readonly title: string | null;
    readonly notes: string | null;
}
