import type { PlanPhase } from '../../Domain/PlanPhase';
import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';
import type { WorkStatus } from '../../../Shared/Domain/WorkStatus';

export type StepTiming = { readonly offsetDays: number; readonly deadline: null } | { readonly offsetDays: null; readonly deadline: Day };

export interface AddPlanStep {
    readonly releaseId: Id<'Release'>;
    readonly title: string;
    readonly phase: PlanPhase;
    readonly when: StepTiming;
    readonly pinnedOn: Day | null;
    readonly notes: string | null;
    readonly status: WorkStatus;
}
