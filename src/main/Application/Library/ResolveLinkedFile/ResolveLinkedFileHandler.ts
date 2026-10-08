import type { FileLink } from '../../../Domain/Library/FileLink';
import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import { FileTypes } from '../../../Domain/Library/FileType';
import { LibraryPath } from '../../../Domain/Library/LibraryPath';
import type { Id } from '../../../Domain/Shared/Id';
import type { FileLinkPresenter } from '../FileLinkPresenter';
import type { FileSystem, PathFacts } from '../FileSystem';
import type { LinkReading, OpensWith } from '../LinkReader';

export interface ResolvedFile {
    readonly absolutePath: string;
    readonly realPath: string | null;
    readonly name: string;
    readonly exists: boolean;
    readonly openable: boolean;
    readonly opensWith: OpensWith;
}

function stillOpenable(link: FileLink, reading: LinkReading, realPath: string, facts: PathFacts): boolean {
    const type = FileTypes.of(realPath, facts.isDirectory);
    return facts.isDirectory === link.isDirectory() && reading.type.openable && type.openable && type.type === reading.type.type;
}

export class ResolveLinkedFileHandler {
    constructor(
        private readonly links: FileLinkRepository,
        private readonly presenter: FileLinkPresenter,
        private readonly fileSystem: FileSystem,
    ) {}

    async handle(id: Id<'FileLink'>): Promise<ResolvedFile> {
        const link = this.links.get(id);
        const reading = await this.presenter.read(link);
        const realPath = await this.fileSystem.canonical(reading.path);
        const facts = realPath === null ? null : await this.fileSystem.stat(realPath);
        const live = realPath === null || facts === null ? null : { realPath, facts };
        return {
            absolutePath: reading.path,
            realPath: live?.realPath ?? null,
            name: LibraryPath.baseName(reading.path),
            exists: live !== null,
            openable: live !== null && stillOpenable(link, reading, live.realPath, live.facts),
            opensWith: reading.opensWith,
        };
    }
}
