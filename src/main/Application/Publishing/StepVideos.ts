import type { ReleaseRepository } from '../../Domain/Catalog/ReleaseRepository';
import type { PlanRepository } from '../../Domain/Planning/PlanRepository';
import type { Day } from '../../Domain/Shared/Day';
import type { Id } from '../../Domain/Shared/Id';
import type { Instant } from '../../Domain/Shared/Instant';
import type { WorkStatus } from '../../Domain/Shared/WorkStatus';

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
