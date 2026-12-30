import type { ReleaseDetailView } from '../../../../contract/views';
import { ReleaseHasSingles } from '../../../Catalog/Domain/Exception/ReleaseHasSingles';
import type { ReleaseRepository } from '../../../Catalog/Domain/ReleaseRepository';
import { ReleaseTypes } from '../../../Catalog/Domain/ReleaseType';
import type { FileLinkRepository } from '../../../Library/Domain/FileLinkRepository';
import { LinkTargetType } from '../../../Library/Domain/LinkTarget';
import type { Plan } from '../../Domain/Plan';
import type { PlanRepository } from '../../Domain/PlanRepository';
import type { Id } from '../../../Shared/Domain/Id';
import { PlanTemplates } from '../../Domain/Template/PlanTemplates';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import type { ChangeReleaseType } from './ChangeReleaseType';

export class ChangeReleaseTypeHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly plans: PlanRepository,
        private readonly links: FileLinkRepository,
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
            plan.reconcile(PlanTemplates.for(command.type), now, this.stepsWithFiles(plan));
            this.releases.save(release);
            this.plans.save(plan);
        });
        return this.show.handle(command.id);
    }

    private stepsWithFiles(plan: Plan): Set<Id<'PlanStep'>> {
        return new Set(
            plan
                .steps()
                .filter((step) => this.links.ofTarget({ type: LinkTargetType.PlanStep, id: step.id() }).length > 0)
                .map((step) => step.id()),
        );
    }
}
