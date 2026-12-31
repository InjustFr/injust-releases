import type { ReleaseRepository } from '../../Catalog/Domain/ReleaseRepository';
import type { PlanRepository } from '../../Planning/Domain/PlanRepository';
import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import type { WorkStatus } from '../../Shared/Domain/WorkStatus';

export interface StepVideoChange {
    readonly text?: { readonly title: string | null; readonly notes: string | null };
    readonly day?: Day | null;
    readonly status?: WorkStatus | null;
}

export class StepVideos {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly plans: PlanRepository,
    ) {}

    state(stepId: Id<'PlanStep'>): { day: Day | null; status: WorkStatus } {
        const plan = this.plans.getByStep(stepId);
        const step = plan.stepById(stepId);
        return { day: step.deadline(this.releases.get(plan.releaseId()).releaseOn()), status: step.status() };
    }

    change(stepId: Id<'PlanStep'>, plannedDay: Day | null, change: StepVideoChange, now: Instant): void {
        const plan = this.plans.getByStep(stepId);
        if (change.text !== undefined) {
            plan.editStep(stepId, change.text.title, change.text.notes);
        }
        const day = change.day ?? null;
        if (day !== null && (plannedDay === null || !day.equals(plannedDay))) {
            plan.moveStep(stepId, day, this.releases.get(plan.releaseId()).releaseOn());
        }
        const status = change.status ?? null;
        if (status !== null) {
            plan.setStepStatus(stepId, status, now);
        }
        this.plans.save(plan);
    }
}
