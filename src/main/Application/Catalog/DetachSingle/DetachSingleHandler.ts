import type { ReleaseDetailView } from '../../../../contract/views';
import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ShowReleaseHandler } from '../ShowRelease/ShowReleaseHandler';
import type { DetachSingle } from './DetachSingle';

export class DetachSingleHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: DetachSingle): Promise<ReleaseDetailView> {
        const now = this.today.now();
        this.transaction.run(() => {
            const single = this.releases.get(command.id);
            single.detach(now);
            this.releases.save(single);
        });
        return this.show.handle(command.id);
    }
}
