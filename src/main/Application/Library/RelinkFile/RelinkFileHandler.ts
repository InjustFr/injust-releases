import type { FileLinkView } from '../../../../contract/views';
import { AlreadyLinked } from '../../../Domain/Library/Exception/AlreadyLinked';
import { PathNotFound } from '../../../Domain/Library/Exception/PathNotFound';
import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import type { LibraryRootRepository } from '../../../Domain/Library/LibraryRootRepository';
import { LinkLocation } from '../../../Domain/Library/LinkLocation';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { FileLinkPresenter } from '../FileLinkPresenter';
import type { FileProbe } from '../FileProbe';
import type { FileSystem } from '../FileSystem';
import type { LinkChoices } from '../LinkChoices';
import { ReadablePaths } from '../ReadablePath';
import type { RelinkFile } from './RelinkFile';

export class RelinkFileHandler {
    constructor(
        private readonly links: FileLinkRepository,
        private readonly roots: LibraryRootRepository,
        private readonly fileSystem: FileSystem,
        private readonly probe: FileProbe,
        private readonly choices: LinkChoices,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly presenter: FileLinkPresenter,
    ) {}

    async handle(command: RelinkFile): Promise<FileLinkView> {
        this.links.get(command.linkId);
        const file = await ReadablePaths.read(this.fileSystem, command.path);
        if (file === null) {
            throw new PathNotFound(ReadablePaths.nameOf(command.path));
        }
        const now = this.today.now();
        const link = this.transaction.run(() => {
            const relinked = this.links.get(command.linkId);
            const location = LinkLocation.of(file.path, this.roots.all());
            const taken = this.links.ofTarget(relinked.target()).some((other) => other.id() !== relinked.id() && other.isAt(location));
            if (taken) {
                throw new AlreadyLinked(file.name);
            }
            relinked.relink(location, file.isDirectory);
            this.links.save(relinked);
            this.choices.recheck(relinked, now);
            return relinked;
        });
        this.probe.clear();
        return this.presenter.view(link);
    }
}
