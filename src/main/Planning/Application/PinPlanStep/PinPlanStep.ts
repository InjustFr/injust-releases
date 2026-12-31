import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';

export interface PinPlanStep {
    readonly stepId: Id<'PlanStep'>;
    readonly on: Day | null;
}
