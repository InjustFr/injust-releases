import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';

export interface MovePlanStep {
    readonly stepId: Id<'PlanStep'>;
    readonly deadline: Day;
}
