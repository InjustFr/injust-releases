import type { PlanPhase } from '../../../Domain/Planning/PlanPhase';
import type { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';

export type StepTiming = { readonly offsetDays: number; readonly deadline: null } | { readonly offsetDays: null; readonly deadline: Day };

export interface AddPlanStep {
    readonly releaseId: Id<'Release'>;
    readonly title: string;
    readonly phase: PlanPhase;
    readonly when: StepTiming;
}
