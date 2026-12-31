import type { PlanRepository } from '../../Domain/PlanRepository';
import type { Id } from '../../../Shared/Domain/Id';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { EditPlanStep } from './EditPlanStep';

export class EditPlanStepHandler {
    constructor(
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
    ) {}

    handle(command: EditPlanStep): Id<'Release'> {
        return this.transaction.run(() => {
            const plan = this.plans.getByStep(command.stepId);
            plan.editStep(command.stepId, command.title, command.notes);
            this.plans.save(plan);
            return plan.releaseId();
        });
    }
}
