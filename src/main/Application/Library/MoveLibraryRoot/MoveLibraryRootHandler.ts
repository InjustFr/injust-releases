import type { LibraryView } from '../../../../contract/views';
import { NotADirectory } from '../../../Domain/Library/Exception/NotADirectory';
import type { LibraryRootRepository } from '../../../Domain/Library/LibraryRootRepository';
import { LibraryRoots } from '../../../Domain/Library/LibraryRoots';
import type { Transaction } from '../../Transaction';
import type { FileProbe } from '../FileProbe';
import type { FileSystem } from '../FileSystem';
import { ReadablePaths } from '../ReadablePath';
import type { ShowLibraryHandler } from '../ShowLibrary/ShowLibraryHandler';
import type { MoveLibraryRoot } from './MoveLibraryRoot';

export class MoveLibraryRootHandler {
    constructor(
        private readonly roots: LibraryRootRepository,
        private readonly fileSystem: FileSystem,
        private readonly probe: FileProbe,
        private readonly transaction: Transaction,
        private readonly show: ShowLibraryHandler,
    ) {}

    async handle(command: MoveLibraryRoot): Promise<LibraryView> {
        this.roots.get(command.id);
        const folder = await ReadablePaths.read(this.fileSystem, command.path);
        if (folder?.isDirectory !== true) {
            throw new NotADirectory(ReadablePaths.nameOf(command.path));
        }
        this.transaction.run(() => {
            const root = this.roots.get(command.id);
            LibraryRoots.ensurePath(this.roots.all(), folder.path, root);
            root.moveTo(folder.path);
            this.roots.save(root);
        });
        this.probe.clear();
        return this.show.handle();
    }
}
