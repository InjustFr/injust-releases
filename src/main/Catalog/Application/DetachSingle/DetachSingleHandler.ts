import type { ReleaseRepository } from '../../Domain/ReleaseRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { DetachSingle } from './DetachSingle';

export class DetachSingleHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: DetachSingle): void {
        const now = this.today.now();
        this.transaction.run(() => {
            const single = this.releases.get(command.id);
            single.detach(now);
            this.releases.save(single);
        });
    }
}
