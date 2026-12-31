import type { ReleaseDetailView } from '../../../../contract/views';
import type { PlanRepository } from '../../Domain/PlanRepository';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { SetStepStatus } from './SetStepStatus';

export class SetStepStatusHandler {
    constructor(
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: SetStepStatus): Promise<ReleaseDetailView> {
        const now = this.today.now();
        const releaseId = this.transaction.run(() => {
            const plan = this.plans.getByStep(command.stepId);
            plan.setStepStatus(command.stepId, command.status, now);
            this.plans.save(plan);
            return plan.releaseId();
        });
        return this.show.handle(releaseId);
    }
}
