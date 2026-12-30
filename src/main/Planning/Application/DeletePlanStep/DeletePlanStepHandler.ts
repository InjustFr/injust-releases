import type { ReleaseDetailView } from '../../../../contract/views';
import type { PlanRepository } from '../../Domain/PlanRepository';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import type { Transaction } from '../../../Shared/Application/Transaction';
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
