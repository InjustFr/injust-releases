import type { CreatedView } from '../../../../contract/views';
import { Release } from '../../../Catalog/Domain/Release';
import { ReleaseLaunch } from '../../Domain/ReleaseLaunch';
import type { ReleaseRepository } from '../../../Catalog/Domain/ReleaseRepository';
import { ReleaseTones } from '../../../Catalog/Domain/ReleaseTone';
import type { PlanRepository } from '../../Domain/PlanRepository';
import { PlanTemplates } from '../../Domain/Template/PlanTemplates';
import { newId } from '../../../Shared/Domain/Id';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { CreateRelease } from './CreateRelease';

export class CreateReleaseHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly plans: PlanRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: CreateRelease): CreatedView {
        const now = this.today.now();
        return this.transaction.run(() => {
            const tone = command.tone ?? ReleaseTones.next(this.releases.count());
            const release = Release.create(newId<'Release'>(), command.title, command.type, command.releaseOn, tone, now);
            const plan = ReleaseLaunch.start(release, PlanTemplates.for(command.type), this.today.date(), now);
            this.releases.add(release);
            this.plans.save(plan);
            return { id: release.id() };
        });
    }
}
