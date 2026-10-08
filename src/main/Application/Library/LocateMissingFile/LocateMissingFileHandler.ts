import type { LocateView } from '../../../../contract/views';
import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import { LibraryPath } from '../../../Domain/Library/LibraryPath';
import type { PreferencesRepository } from '../../../Domain/Preferences/PreferencesRepository';
import type { Id } from '../../../Domain/Shared/Id';
import type { FileLinkPresenter } from '../FileLinkPresenter';
import type { FileSystem } from '../FileSystem';
import type { FileProbe } from '../FileProbe';
import type { FolderWalker } from '../FolderWalker';
import type { LinkReading } from '../LinkReader';

export const LOCATE_MAX_DEPTH = 6;
export const LOCATE_MAX_ENTRIES = 20_000;
export const LOCATE_MAX_CANDIDATES = 20;

const matchKey = (name: string): string => name.normalize('NFC').toLowerCase();

export class LocateMissingFileHandler {
    constructor(
        private readonly links: FileLinkRepository,
        private readonly presenter: FileLinkPresenter,
        private readonly fileSystem: FileSystem,
        private readonly probe: FileProbe,
        private readonly walker: FolderWalker,
        private readonly preferences: PreferencesRepository,
    ) {}

    async handle(id: Id<'FileLink'>): Promise<LocateView> {
        const link = this.links.get(id);
        const reading = await this.presenter.read(link);
        const folder = await this.searchFolder(reading);
        const backup = this.preferences.get().backup().folder;
        const walk = await this.walker.walk(folder, {
            maxDepth: LOCATE_MAX_DEPTH,
            maxEntries: LOCATE_MAX_ENTRIES,
            skipped: backup === null ? [] : [backup],
        });
        const wanted = matchKey(LibraryPath.baseName(reading.path));
        const matches = walk.entries.filter(
            (entry) => entry.isDirectory === link.isDirectory() && entry.path !== reading.path && matchKey(entry.name) === wanted,
        );
        const candidates = await Promise.all(
            matches.slice(0, LOCATE_MAX_CANDIDATES).map(async (entry) => {
                const facts = await this.probe.facts(entry.path);
                return {
                    path: entry.path,
                    displayPath: LibraryPath.display(entry.path, this.presenter.home),
                    sizeBytes: facts.sizeBytes ?? 0,
                    modifiedAt: facts.modifiedAt?.toString() ?? '',
                };
            }),
        );
        return {
            link: await this.presenter.view(link),
            candidates,
            truncated: walk.truncated || matches.length > LOCATE_MAX_CANDIDATES,
        };
    }

    private async searchFolder(reading: LinkReading): Promise<string> {
        if (reading.root !== null && (await this.fileSystem.stat(reading.root.path()))?.isDirectory === true) {
            return reading.root.path();
        }
        let folder = LibraryPath.parent(reading.path);
        while (folder !== '/' && (await this.fileSystem.stat(folder))?.isDirectory !== true) {
            folder = LibraryPath.parent(folder);
        }
        return folder;
    }
}
