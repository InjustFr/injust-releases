import type { LibraryRootRepository } from '../../../Domain/Library/LibraryRootRepository';
import type { Id } from '../../../Domain/Shared/Id';
import type { FileProbe } from '../FileProbe';

export interface ResolvedRoot {
    readonly path: string;
    readonly name: string;
    readonly exists: boolean;
}

export class ResolveLibraryRootHandler {
    constructor(
        private readonly roots: LibraryRootRepository,
        private readonly probe: FileProbe,
    ) {}

    async handle(id: Id<'LibraryRoot'>): Promise<ResolvedRoot> {
        const root = this.roots.get(id);
        const facts = await this.probe.facts(root.path());
        return { path: root.path(), name: root.name(), exists: facts.exists && facts.isDirectory };
    }
}
