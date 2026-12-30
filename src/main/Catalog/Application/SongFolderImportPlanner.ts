import { SongFolderClassifier, type FolderClassification } from '../../Library/Domain/SongFolderClassifier';
import type { PreferencesRepository } from '../../Preferences/Domain/PreferencesRepository';
import type { CatalogReader } from '../../Publishing/Application/CatalogReader';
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
        private readonly reader: CatalogReader,
        private readonly preferences: PreferencesRepository,
    ) {}

    async plan(folder: string): Promise<ImportPlan> {
        const backup = this.preferences.get().backup().folder;
        const scan = await this.scanner.scan(folder, backup === null ? [] : [backup]);
        const catalogue = ImportCatalogues.of(this.reader.snapshot());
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
