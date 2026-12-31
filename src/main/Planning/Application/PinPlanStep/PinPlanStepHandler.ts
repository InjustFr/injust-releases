import type { ReleaseRepository } from '../../../Catalog/Domain/ReleaseRepository';
import type { PlanRepository } from '../../Domain/PlanRepository';
import type { Id } from '../../../Shared/Domain/Id';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { PinPlanStep } from './PinPlanStep';

export class PinPlanStepHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
    ) {}

    handle(command: PinPlanStep): Id<'Release'> {
        return this.transaction.run(() => {
            const plan = this.plans.getByStep(command.stepId);
            const release = this.releases.get(plan.releaseId());
            plan.pinStep(command.stepId, command.on, release.releaseOn());
            this.plans.save(plan);
            return plan.releaseId();
        });
    }
}
