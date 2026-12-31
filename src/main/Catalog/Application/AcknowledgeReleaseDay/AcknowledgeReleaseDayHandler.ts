import type { ReleaseDetailView } from '../../../../contract/views';
import type { ReleaseRepository } from '../../Domain/ReleaseRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import type { AcknowledgeReleaseDay } from './AcknowledgeReleaseDay';

export class AcknowledgeReleaseDayHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: AcknowledgeReleaseDay): Promise<ReleaseDetailView> {
        const today = this.today.date();
        const now = this.today.now();
        this.transaction.run(() => {
            const release = this.releases.get(command.id);
            release.celebrate(today, now);
            this.releases.save(release);
        });
        return this.show.handle(command.id);
    }
}
