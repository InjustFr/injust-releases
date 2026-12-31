import type { ReleaseRepository } from '../../Domain/ReleaseRepository';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { DeleteRelease } from './DeleteRelease';

export class DeleteReleaseHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly transaction: Transaction,
    ) {}

    handle(command: DeleteRelease): null {
        this.transaction.run(() => {
            this.releases.remove(this.releases.get(command.id));
        });
        return null;
    }
}
