import type { ImportCandidateView, ImportPreviewView } from '../../../../contract/views';
import { FileKindPolicy } from '../../../Domain/Library/FileKindPolicy';
import { FolderTitle } from '../../../Domain/Library/FolderTitle';
import { LibraryPath } from '../../../Domain/Library/LibraryPath';
import { LinkTargetType } from '../../../Domain/Library/LinkTarget';
import { SongFolderClassifier } from '../../../Domain/Library/SongFolderClassifier';
import { LinkWriter } from '../LinkWriter';
import type { ClassifiedFolder, SongFolderImportPlanner } from '../SongFolderImportPlanner';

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
                      version: LinkWriter.versionOf(bounceKind, folder.bounce.name),
                      modifiedAt: folder.bounce.modifiedAt.toString(),
                  },
        selectedByDefault: SongFolderClassifier.selectedByDefault(result.classification),
    };
}

export class PreviewSongFolderImportHandler {
    constructor(
        private readonly planner: SongFolderImportPlanner,
        private readonly home: string,
    ) {}

    async handle(folder: string): Promise<ImportPreviewView> {
        const plan = await this.planner.plan(folder);
        return {
            folder: plan.folder,
            displayFolder: LibraryPath.display(plan.folder, this.home),
            candidates: plan.folders.map(candidate),
            truncated: plan.truncated,
        };
    }
}
