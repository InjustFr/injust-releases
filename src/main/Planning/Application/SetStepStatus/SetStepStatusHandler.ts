import type { PlanRepository } from '../../Domain/PlanRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Id } from '../../../Shared/Domain/Id';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { SetStepStatus } from './SetStepStatus';

export class SetStepStatusHandler {
    constructor(
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: SetStepStatus): Id<'Release'> {
        const now = this.today.now();
        return this.transaction.run(() => {
            const plan = this.plans.getByStep(command.stepId);
            plan.setStepStatus(command.stepId, command.status, now);
            this.plans.save(plan);
            return plan.releaseId();
        });
    }
}
