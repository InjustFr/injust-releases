import type { ReleaseDetailView } from '../../../../contract/views';
import type { ReleaseRepository } from '../../Domain/ReleaseRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import type { SingleFamilies } from '../SingleFamilies';
import type { ReorderTracks } from './ReorderTracks';

export class ReorderTracksHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly families: SingleFamilies,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: ReorderTracks): Promise<ReleaseDetailView> {
        const now = this.today.now();
        this.transaction.run(() => {
            const release = this.releases.get(command.releaseId);
            this.families.editTracklist(release, () => {
                release.reorderTracks(command.songIds, now);
            });
            this.releases.save(release);
        });
        return this.show.handle(command.releaseId);
    }
}
