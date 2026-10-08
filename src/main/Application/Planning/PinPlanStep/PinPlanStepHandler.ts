import type { ReleaseDetailView } from '../../../../contract/views';
import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import type { PlanRepository } from '../../../Domain/Planning/PlanRepository';
import type { ShowReleaseHandler } from '../../Catalog/ShowRelease/ShowReleaseHandler';
import type { Transaction } from '../../Transaction';
import type { PinPlanStep } from './PinPlanStep';

export class PinPlanStepHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: PinPlanStep): Promise<ReleaseDetailView> {
        const releaseId = this.transaction.run(() => {
            const plan = this.plans.getByStep(command.stepId);
            const release = this.releases.get(plan.releaseId());
            plan.pinStep(command.stepId, command.on, release.releaseOn());
            this.plans.save(plan);
            return plan.releaseId();
        });
        return this.show.handle(releaseId);
    }
}
