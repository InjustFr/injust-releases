import type { ReleaseDetailView } from '../../../../contract/views';
import type { PlanRepository } from '../../../Domain/Planning/PlanRepository';
import type { ShowReleaseHandler } from '../../Catalog/ShowRelease/ShowReleaseHandler';
import type { Transaction } from '../../Transaction';
import type { DeletePlanStep } from './DeletePlanStep';

export class DeletePlanStepHandler {
    constructor(
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: DeletePlanStep): Promise<ReleaseDetailView> {
        const releaseId = this.transaction.run(() => {
            const plan = this.plans.getByStep(command.stepId);
            plan.deleteStep(command.stepId);
            this.plans.save(plan);
            return plan.releaseId();
        });
        return this.show.handle(releaseId);
    }
}
