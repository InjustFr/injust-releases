import type { ImportCandidateView, ImportPreviewView } from '../../../../contract/views';
import { FileKindPolicy } from '../../../Domain/Library/FileKindPolicy';
import { FolderTitle } from '../../../Domain/Library/FolderTitle';
import { LibraryPath } from '../../../Domain/Library/LibraryPath';
import { LinkTargetType } from '../../../Domain/Library/LinkTarget';
import { MasterVersion } from '../../../Domain/Library/MasterVersion';
import { SongFolderClassifier, type FolderClassification } from '../../../Domain/Library/SongFolderClassifier';
import type { PreferencesRepository } from '../../../Domain/Preferences/PreferencesRepository';
import type { CatalogReader } from '../../CatalogReader';
import { ImportCatalogues } from '../ImportCatalogues';
import type { ScannedFolder, SongFolderScanner } from '../SongFolderScanner';

export interface ClassifiedFolder {
    readonly folder: ScannedFolder;
    readonly result: FolderClassification;
}

export interface ImportPlan {
    readonly folder: string;
    readonly folders: ClassifiedFolder[];
    readonly truncated: boolean;
}

function candidate(entry: ClassifiedFolder): ImportCandidateView {
    const { folder, result } = entry;
    const bounceKind = folder.bounce === null ? null : FileKindPolicy.infer(folder.bounce.path, false, LinkTargetType.Song);
    return {
        name: folder.name,
        path: folder.path,
        classification: result.classification,
        title: FolderTitle.of(folder.name),
        song: result.song === null ? null : { id: result.song.id, title: result.song.title },
        variantOf: result.variantOf,
        songFolders: folder.songFolders,
        logicProject: folder.project === null ? null : { name: folder.project.name, modifiedAt: folder.project.modifiedAt.toString() },
        bounce:
            folder.bounce === null || bounceKind === null
                ? null
                : {
                      name: folder.bounce.name,
                      kind: bounceKind,
                      version: FileKindPolicy.isVersioned(bounceKind) ? MasterVersion.parse(folder.bounce.name) : null,
                      modifiedAt: folder.bounce.modifiedAt.toString(),
                  },
        selectedByDefault: SongFolderClassifier.selectedByDefault(result.classification),
    };
}

export class PreviewSongFolderImportHandler {
    constructor(
        private readonly scanner: SongFolderScanner,
        private readonly reader: CatalogReader,
        private readonly preferences: PreferencesRepository,
        private readonly home: string,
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

    async handle(folder: string): Promise<ImportPreviewView> {
        const plan = await this.plan(folder);
        return {
            folder: plan.folder,
            displayFolder: LibraryPath.display(plan.folder, this.home),
            candidates: plan.folders.map(candidate),
            truncated: plan.truncated,
        };
    }
}
