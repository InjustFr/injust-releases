import type { ReleaseDetailView } from '../../../../contract/views';
import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ReleaseLinks } from '../ReleaseLinks';
import type { ShowReleaseHandler } from '../ShowRelease/ShowReleaseHandler';
import type { ChooseCover } from './ChooseCover';

export class ChooseCoverHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly links: ReleaseLinks,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: ChooseCover): Promise<ReleaseDetailView> {
        const now = this.today.now();
        this.transaction.run(() => {
            const release = this.releases.get(command.releaseId);
            release.chooseCover(command.linkId === null ? null : this.links.get(command.linkId), now);
            this.releases.save(release);
        });
        return this.show.handle(command.releaseId);
    }
}
