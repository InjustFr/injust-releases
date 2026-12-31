import { SongFolderClassifier, type FolderClassification } from '../../Library/Domain/SongFolderClassifier';
import type { PreferencesRepository } from '../../Preferences/Domain/PreferencesRepository';
import type { FileLinkRepository } from '../../Library/Domain/FileLinkRepository';
import type { LibraryRootRepository } from '../../Library/Domain/LibraryRootRepository';
import type { SongRepository } from '../../Studio/Domain/SongRepository';
import { ImportCatalogues } from './ImportCatalogues';
import type { ScannedFolder, SongFolderScanner } from './SongFolderScanner';

export interface ClassifiedFolder {
    readonly folder: ScannedFolder;
    readonly result: FolderClassification;
}

export interface ImportPlan {
    readonly folder: string;
    readonly folders: ClassifiedFolder[];
    readonly truncated: boolean;
}

export class SongFolderImportPlanner {
    constructor(
        private readonly scanner: SongFolderScanner,
        private readonly songs: SongRepository,
        private readonly links: FileLinkRepository,
        private readonly roots: LibraryRootRepository,
        private readonly preferences: PreferencesRepository,
    ) {}

    async plan(folder: string): Promise<ImportPlan> {
        const backup = this.preferences.get().backup().folder;
        const scan = await this.scanner.scan(folder, backup === null ? [] : [backup]);
        const catalogue = ImportCatalogues.of(this.songs.all(), this.links.all(), this.roots.all());
        return {
            folder: scan.folder,
            folders: scan.folders.map((scanned) => ({
                folder: scanned,
                result: SongFolderClassifier.classify(scanned, scan.folders, catalogue),
            })),
            truncated: scan.truncated,
        };
    }
}
