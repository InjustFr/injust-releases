import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import type { Id } from '../../../Domain/Shared/Id';
import type { Transaction } from '../../Transaction';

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
