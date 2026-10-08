import type { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';

export interface PinPlanStep {
    readonly stepId: Id<'PlanStep'>;
    readonly on: Day | null;
}
