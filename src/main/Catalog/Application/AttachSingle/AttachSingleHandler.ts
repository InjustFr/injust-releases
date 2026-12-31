import type { ReleaseRepository } from '../../Domain/ReleaseRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { SingleFamilies } from '../SingleFamilies';
import type { AttachSingle } from './AttachSingle';

export class AttachSingleHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly families: SingleFamilies,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: AttachSingle): void {
        const now = this.today.now();
        this.transaction.run(() => {
            const single = this.releases.get(command.id);
            const parent = this.releases.get(command.parentId);
            this.families.attach(single, parent, now);
            this.releases.save(single);
        });
    }
}
