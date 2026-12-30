import type { ReleaseDetailView } from '../../../../contract/views';
import type { ReleaseRepository } from '../../../Catalog/Domain/ReleaseRepository';
import type { PlanRepository } from '../../Domain/PlanRepository';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { CatchUpPlan } from './CatchUpPlan';

export class CatchUpPlanHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: CatchUpPlan): Promise<ReleaseDetailView> {
        const today = this.today.date();
        const now = this.today.now();
        this.transaction.run(() => {
            const release = this.releases.get(command.releaseId);
            const plan = this.plans.of(release.id());
            plan.catchUp(command.status, release.releaseOn(), today, now);
            this.plans.save(plan);
        });
        return this.show.handle(command.releaseId);
    }
}
