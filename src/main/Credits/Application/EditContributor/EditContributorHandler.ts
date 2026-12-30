import type { ContributorsView } from '../../../../contract/views';
import { SelfFeatured } from '../../Domain/Exception/SelfFeatured';
import type { ContributorRepository } from '../../Domain/ContributorRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import { ContributorRules } from '../ContributorRules';
import type { ListContributorsHandler } from '../ListContributors/ListContributorsHandler';
import type { EditContributor } from './EditContributor';

export class EditContributorHandler {
    constructor(
        private readonly contributors: ContributorRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly list: ListContributorsHandler,
    ) {}

    handle(command: EditContributor): ContributorsView {
        const now = this.today.now();
        this.transaction.run(() => {
            const contributor = this.contributors.get(command.id);
            contributor.edit(command, now);
            ContributorRules.ensureUnique(contributor, this.contributors);
            if (contributor.isSelf() && this.contributors.featuredCount(contributor.id()) > 0) {
                throw new SelfFeatured(contributor.creditedName());
            }
            this.contributors.save(contributor);
        });
        return this.list.handle();
    }
}
