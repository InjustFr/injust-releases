import type { LibraryView } from '../../../../contract/views';
import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import { LibraryPath } from '../../../Domain/Library/LibraryPath';
import type { LibraryRoot } from '../../../Domain/Library/LibraryRoot';
import type { LibraryRootRepository } from '../../../Domain/Library/LibraryRootRepository';
import { LibraryRoots } from '../../../Domain/Library/LibraryRoots';
import type { FileProbe } from '../FileProbe';
import type { FileSystem } from '../FileSystem';
import { LibraryViews, type SuggestedRoot } from '../LibraryViews';
import { LinkReader } from '../LinkReader';

export const DEFAULT_ROOTS: readonly { name: string; folders: readonly string[] }[] = [
    { name: 'Music', folders: ['Music', 'Injust'] },
    { name: 'Nextcloud', folders: ['Nextcloud', 'Injust'] },
];

export class ShowLibraryHandler {
    constructor(
        private readonly roots: LibraryRootRepository,
        private readonly links: FileLinkRepository,
        private readonly reader: LinkReader,
        private readonly probe: FileProbe,
        private readonly fileSystem: FileSystem,
    ) {}

    async handle(): Promise<LibraryView> {
        const roots = LibraryRoots.ordered(this.roots.all());
        const links = this.links.all();
        const readings = await this.reader.read(links, LinkReader.rootsById(roots));
        const home = this.reader.home;
        const views = await Promise.all(
            roots.map(async (root) => {
                const facts = await this.probe.facts(root.path());
                const under = links.filter((link) => link.rootId() === root.id());
                return LibraryViews.root(root, facts.exists && facts.isDirectory, under, readings, home);
            }),
        );
        const outside = links.filter((link) => link.rootId() === null);
        return LibraryViews.library(views, await this.suggestions(roots), outside, readings, home);
    }

    private async suggestions(roots: readonly LibraryRoot[]): Promise<SuggestedRoot[]> {
        const found = await Promise.all(
            DEFAULT_ROOTS.map(async (candidate): Promise<SuggestedRoot | null> => {
                const raw = candidate.folders.reduce(
                    (folder, name) => LibraryPath.join(folder, name),
                    LibraryPath.normalize(this.reader.home),
                );
                const path = await this.fileSystem.canonical(raw);
                if (path === null || (await this.fileSystem.stat(path))?.isDirectory !== true) {
                    return null;
                }
                return roots.some((root) => LibraryPath.overlaps(root.path(), path)) ? null : { name: candidate.name, path };
            }),
        );
        return found.filter((root) => root !== null);
    }
}
