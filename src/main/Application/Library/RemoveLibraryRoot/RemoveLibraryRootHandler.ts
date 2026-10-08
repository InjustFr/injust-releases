import type { LibraryView } from '../../../../contract/views';
import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import type { LibraryRootRepository } from '../../../Domain/Library/LibraryRootRepository';
import { LinkLocation } from '../../../Domain/Library/LinkLocation';
import type { Id } from '../../../Domain/Shared/Id';
import type { Transaction } from '../../Transaction';
import type { FileProbe } from '../FileProbe';
import type { ShowLibraryHandler } from '../ShowLibrary/ShowLibraryHandler';

export class RemoveLibraryRootHandler {
    constructor(
        private readonly roots: LibraryRootRepository,
        private readonly links: FileLinkRepository,
        private readonly probe: FileProbe,
        private readonly transaction: Transaction,
        private readonly show: ShowLibraryHandler,
    ) {}

    handle(id: Id<'LibraryRoot'>): Promise<LibraryView> {
        this.transaction.run(() => {
            const root = this.roots.get(id);
            const byId = new Map([[root.id(), root]]);
            for (const link of this.links.underRoot(id)) {
                link.rebase(null, LinkLocation.resolve(link.location(), byId));
                this.links.save(link);
            }
            this.roots.remove(root);
        });
        this.probe.clear();
        return this.show.handle();
    }
}
