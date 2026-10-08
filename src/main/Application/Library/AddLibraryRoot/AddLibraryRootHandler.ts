import type { LibraryView } from '../../../../contract/views';
import { NotADirectory } from '../../../Domain/Library/Exception/NotADirectory';
import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import { LibraryRoot } from '../../../Domain/Library/LibraryRoot';
import type { LibraryRootRepository } from '../../../Domain/Library/LibraryRootRepository';
import { LibraryRoots } from '../../../Domain/Library/LibraryRoots';
import { newId } from '../../../Domain/Shared/Id';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { FileProbe } from '../FileProbe';
import type { FileSystem } from '../FileSystem';
import { ReadablePaths } from '../ReadablePath';
import type { ShowLibraryHandler } from '../ShowLibrary/ShowLibraryHandler';
import type { AddLibraryRoot } from './AddLibraryRoot';

export class AddLibraryRootHandler {
    constructor(
        private readonly roots: LibraryRootRepository,
        private readonly links: FileLinkRepository,
        private readonly fileSystem: FileSystem,
        private readonly probe: FileProbe,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowLibraryHandler,
    ) {}

    async handle(command: AddLibraryRoot): Promise<LibraryView> {
        const folder = await ReadablePaths.read(this.fileSystem, command.path);
        if (folder?.isDirectory !== true) {
            throw new NotADirectory(ReadablePaths.nameOf(command.path));
        }
        this.transaction.run(() => {
            const roots = this.roots.all();
            LibraryRoots.ensureName(roots, command.name);
            LibraryRoots.ensurePath(roots, folder.path);
            const root = LibraryRoot.create(
                newId<'LibraryRoot'>(),
                command.name,
                folder.path,
                LibraryRoots.nextPosition(roots),
                this.today.now(),
            );
            this.roots.add(root);
            for (const link of this.links.withoutRoot()) {
                const location = link.location();
                if (location.kind === 'absolute' && root.contains(location.absolutePath)) {
                    link.rebase(root, location.absolutePath);
                    this.links.save(link);
                }
            }
        });
        this.probe.clear();
        return this.show.handle();
    }
}
