import type { ContributorsView } from '../../../../contract/views';
import type { ContributorRepository } from '../../Domain/ContributorRepository';
import { ContributorCredited } from '../../Domain/Exception/ContributorCredited';
import type { Id } from '../../../Shared/Domain/Id';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ListContributorsHandler } from '../ListContributors/ListContributorsHandler';

export class DeleteContributorHandler {
    constructor(
        private readonly contributors: ContributorRepository,
        private readonly transaction: Transaction,
        private readonly list: ListContributorsHandler,
    ) {}

    handle(id: Id<'Contributor'>): ContributorsView {
        this.transaction.run(() => {
            const contributor = this.contributors.get(id);
            const songs = this.contributors.creditCount(id);
            if (songs > 0) {
                throw new ContributorCredited(contributor.creditedName(), songs);
            }
            this.contributors.remove(contributor);
        });
        return this.list.handle();
    }
}
