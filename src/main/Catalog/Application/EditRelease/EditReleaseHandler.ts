import type { ReleaseDetailView } from '../../../../contract/views';
import { DuplicateUpc } from '../../Domain/Exception/DuplicateUpc';
import type { ReleaseRepository } from '../../Domain/ReleaseRepository';
import { Upc } from '../../Domain/Upc';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import type { EditRelease } from './EditRelease';

export class EditReleaseHandler {
    constructor(
        private readonly releases: ReleaseRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowReleaseHandler,
    ) {}

    handle(command: EditRelease): Promise<ReleaseDetailView> {
        const upc = command.upc === null || command.upc.trim() === '' ? null : Upc.of(command.upc);
        const now = this.today.now();
        this.transaction.run(() => {
            const release = this.releases.get(command.id);
            const holder = upc === null ? null : this.releases.byUpc(upc);
            if (upc !== null && holder !== null && holder.id() !== release.id()) {
                throw new DuplicateUpc(upc.toString(), holder.title());
            }
            release.rename(command.title, now);
            release.describe(command.notes, now);
            release.tag(upc, now);
            release.paint(command.tone, now);
            this.releases.save(release);
        });
        return this.show.handle(command.id);
    }
}
