import type { ContributorsView } from '../../../../contract/views';
import type { ContributorRepository } from '../../../Domain/Credits/ContributorRepository';
import { ContributorCredited } from '../../../Domain/Credits/Exception/ContributorCredited';
import type { Id } from '../../../Domain/Shared/Id';
import type { Transaction } from '../../Transaction';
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
