import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import { LibraryPath } from '../../../Domain/Library/LibraryPath';
import type { Id } from '../../../Domain/Shared/Id';
import type { FileLinkPresenter } from '../FileLinkPresenter';
import type { OpensWith } from '../LinkReader';

export interface ResolvedFile {
    readonly absolutePath: string;
    readonly name: string;
    readonly exists: boolean;
    readonly openable: boolean;
    readonly opensWith: OpensWith;
}

export class ResolveLinkedFileHandler {
    constructor(
        private readonly links: FileLinkRepository,
        private readonly presenter: FileLinkPresenter,
    ) {}

    async handle(id: Id<'FileLink'>): Promise<ResolvedFile> {
        const reading = await this.presenter.read(this.links.get(id));
        return {
            absolutePath: reading.path,
            name: LibraryPath.baseName(reading.path),
            exists: reading.facts.exists,
            openable: reading.type.openable,
            opensWith: reading.opensWith,
        };
    }
}
