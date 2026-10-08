import type { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';

export interface MovePlanStep {
    readonly stepId: Id<'PlanStep'>;
    readonly deadline: Day;
}
