import type { Id } from '../../../Domain/Shared/Id';

export interface EditPlanStep {
    readonly stepId: Id<'PlanStep'>;
    readonly title: string | null;
    readonly notes: string | null;
}
