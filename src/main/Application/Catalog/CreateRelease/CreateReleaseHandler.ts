import type { CreatedView } from '../../../../contract/views';
import { Release } from '../../../Domain/Catalog/Release';
import { ReleaseLaunch } from '../../../Domain/Catalog/ReleaseLaunch';
import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import { ReleaseTones } from '../../../Domain/Catalog/ReleaseTone';
import type { PlanRepository } from '../../../Domain/Planning/PlanRepository';
import { PlanTemplates } from '../../../Domain/Planning/Template/PlanTemplates';
import { newId } from '../../../Domain/Shared/Id';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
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
