import type { ReleaseRepository } from '../../../Catalog/Domain/ReleaseRepository';
import type { PlanRepository } from '../../Domain/PlanRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { CatchUpPlan } from './CatchUpPlan';

export class CatchUpPlanHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: CatchUpPlan): void {
        const today = this.today.date();
        const now = this.today.now();
        this.transaction.run(() => {
            const release = this.releases.get(command.releaseId);
            const plan = this.plans.of(release.id());
            plan.catchUp(command.status, release.releaseOn(), today, now);
            this.plans.save(plan);
        });
    }
}
