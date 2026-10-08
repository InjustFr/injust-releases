import type { ReleaseDetailView } from '../../../../contract/views';
import { ReleaseHasSingles } from '../../../Domain/Catalog/Exception/ReleaseHasSingles';
import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import { ReleaseTypes } from '../../../Domain/Catalog/ReleaseType';
import type { PlanRepository } from '../../../Domain/Planning/PlanRepository';
import { PlanTemplates } from '../../../Domain/Planning/Template/PlanTemplates';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ShowReleaseHandler } from '../ShowRelease/ShowReleaseHandler';
import type { ChangeReleaseType } from './ChangeReleaseType';

export class ChangeReleaseTypeHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: ChangeReleaseType): Promise<ReleaseDetailView> {
        const now = this.today.now();
        this.transaction.run(() => {
            const release = this.releases.get(command.id);
            const singles = this.releases.childrenOf(release.id());
            if (!ReleaseTypes.canHaveSingles(command.type) && singles.length > 0) {
                throw new ReleaseHasSingles(singles.length);
            }
            release.retype(command.type, now);
            const plan = this.plans.of(release.id());
            plan.reconcile(PlanTemplates.for(command.type), now);
            this.releases.save(release);
            this.plans.save(plan);
        });
        return this.show.handle(command.id);
    }
}
