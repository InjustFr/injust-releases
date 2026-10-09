import type { ContributorsView } from '../../../../contract/views';
import { Contributor } from '../../../Domain/Credits/Contributor';
import type { ContributorRepository } from '../../../Domain/Credits/ContributorRepository';
import { newId } from '../../../Domain/Shared/Id';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { ContributorRules } from '../ContributorRules';
import type { ListContributorsHandler } from '../ListContributors/ListContributorsHandler';
import type { CreateContributor } from './CreateContributor';

export class CreateContributorHandler {
    constructor(
        private readonly contributors: ContributorRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly list: ListContributorsHandler,
    ) {}

    handle(command: CreateContributor): ContributorsView {
        const contributor = Contributor.create(command.id ?? newId<'Contributor'>(), command, this.today.now());
        this.transaction.run(() => {
            ContributorRules.ensureUnique(contributor, this.contributors);
            this.contributors.add(contributor);
        });
        return this.list.handle(contributor.id());
    }
}
