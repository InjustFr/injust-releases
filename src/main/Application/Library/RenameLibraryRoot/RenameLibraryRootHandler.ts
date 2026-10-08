import type { LibraryView } from '../../../../contract/views';
import type { LibraryRootRepository } from '../../../Domain/Library/LibraryRootRepository';
import { LibraryRoots } from '../../../Domain/Library/LibraryRoots';
import type { Transaction } from '../../Transaction';
import type { ShowLibraryHandler } from '../ShowLibrary/ShowLibraryHandler';
import type { RenameLibraryRoot } from './RenameLibraryRoot';

export class RenameLibraryRootHandler {
    constructor(
        private readonly roots: LibraryRootRepository,
        private readonly transaction: Transaction,
        private readonly show: ShowLibraryHandler,
    ) {}

    handle(command: RenameLibraryRoot): Promise<LibraryView> {
        this.transaction.run(() => {
            const root = this.roots.get(command.id);
            LibraryRoots.ensureName(this.roots.all(), command.name, root);
            root.rename(command.name);
            this.roots.save(root);
        });
        return this.show.handle();
    }
}
