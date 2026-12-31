import type { ReleaseDetailView } from '../../../../contract/views';
import type { ReleaseRepository } from '../../../Catalog/Domain/ReleaseRepository';
import type { PlanRepository } from '../../Domain/PlanRepository';
import { newId } from '../../../Shared/Domain/Id';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { AddPlanStep } from './AddPlanStep';

export class AddPlanStepHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: AddPlanStep): Promise<ReleaseDetailView> {
        const now = this.today.now();
        this.transaction.run(() => {
            const release = this.releases.get(command.releaseId);
            const plan = this.plans.of(release.id());
            const { when } = command;
            const stepId = newId<'PlanStep'>();
            if (when.deadline === null) {
                plan.addStep(stepId, command.title, command.phase, when.offsetDays, now);
            } else {
                plan.addStepOn(stepId, command.title, command.phase, when.deadline, release.releaseOn(), now);
            }
            if (command.pinnedOn !== null) {
                plan.pinStep(stepId, command.pinnedOn, release.releaseOn());
            }
            if (command.notes !== null) {
                plan.editStep(stepId, command.title, command.notes);
            }
            plan.setStepStatus(stepId, command.status, now);
            this.plans.save(plan);
        });
        return this.show.handle(command.releaseId);
    }
}
