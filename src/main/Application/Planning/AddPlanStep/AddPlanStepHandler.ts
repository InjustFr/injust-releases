import type { ReleaseDetailView } from '../../../../contract/views';
import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import type { PlanRepository } from '../../../Domain/Planning/PlanRepository';
import { newId } from '../../../Domain/Shared/Id';
import type { ShowReleaseHandler } from '../../Catalog/ShowRelease/ShowReleaseHandler';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { AddPlanStep } from './AddPlanStep';

export class AddPlanStepHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: AddPlanStep): Promise<ReleaseDetailView> {
        const now = this.today.now();
        this.transaction.run(() => {
            const release = this.releases.get(command.releaseId);
            const plan = this.plans.of(release.id());
            const { when } = command;
            if (when.deadline === null) {
                plan.addStep(newId<'PlanStep'>(), command.title, command.phase, when.offsetDays, now);
            } else {
                plan.addStepOn(newId<'PlanStep'>(), command.title, command.phase, when.deadline, release.releaseOn(), now);
            }
            this.plans.save(plan);
        });
        return this.show.handle(command.releaseId);
    }
}
