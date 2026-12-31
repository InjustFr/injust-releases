import type { PlanRepository } from '../../Domain/PlanRepository';
import type { Id } from '../../../Shared/Domain/Id';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { DeletePlanStep } from './DeletePlanStep';

export class DeletePlanStepHandler {
    constructor(
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
    ) {}

    handle(command: DeletePlanStep): Id<'Release'> {
        return this.transaction.run(() => {
            const plan = this.plans.getByStep(command.stepId);
            plan.deleteStep(command.stepId);
            this.plans.save(plan);
            return plan.releaseId();
        });
    }
}
