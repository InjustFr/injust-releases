import type { ReleaseRepository } from '../../../Catalog/Domain/ReleaseRepository';
import type { PlanRepository } from '../../Domain/PlanRepository';
import type { Id } from '../../../Shared/Domain/Id';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { MovePlanStep } from './MovePlanStep';

export class MovePlanStepHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
    ) {}

    handle(command: MovePlanStep): Id<'Release'> {
        return this.transaction.run(() => {
            const plan = this.plans.getByStep(command.stepId);
            const release = this.releases.get(plan.releaseId());
            plan.moveStep(command.stepId, command.deadline, release.releaseOn());
            this.plans.save(plan);
            return plan.releaseId();
        });
    }
}
