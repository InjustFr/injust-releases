import type { ReleaseDetailView } from '../../../../contract/views';
import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import type { PlanRepository } from '../../../Domain/Planning/PlanRepository';
import { PlanTemplates } from '../../../Domain/Planning/Template/PlanTemplates';
import type { ShowReleaseHandler } from '../../Catalog/ShowRelease/ShowReleaseHandler';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { RestoreTemplateSteps } from './RestoreTemplateSteps';

export class RestoreTemplateStepsHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: RestoreTemplateSteps): Promise<ReleaseDetailView> {
        const now = this.today.now();
        this.transaction.run(() => {
            const release = this.releases.get(command.releaseId);
            const plan = this.plans.of(release.id());
            plan.restoreTemplateSteps(PlanTemplates.for(release.type()), new Set(command.skip), now);
            this.plans.save(plan);
        });
        return this.show.handle(command.releaseId);
    }
}
