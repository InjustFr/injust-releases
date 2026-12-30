import type { FileLinkRepository } from '../../Domain/FileLinkRepository';
import type { Id } from '../../../Shared/Domain/Id';
import type { Transaction } from '../../../Shared/Application/Transaction';

export class UnlinkFileHandler {
    constructor(
        private readonly links: FileLinkRepository,
        private readonly transaction: Transaction,
    ) {}

    handle(id: Id<'FileLink'>): null {
        this.transaction.run(() => {
            this.links.remove(this.links.get(id));
        });
        return null;
    }
}
