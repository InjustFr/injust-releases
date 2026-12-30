import { NotADirectory } from '../../Library/Domain/Exception/NotADirectory';
import { PathNotFound } from '../../Library/Domain/Exception/PathNotFound';
import { LibraryPath } from '../../Library/Domain/LibraryPath';
import { FileType, FileTypes } from '../../Library/Domain/FileType';
import { CLIP_IMPORT_DEPTH, CLIP_IMPORT_ENTRIES } from '../Domain/PublishingConstants';
import type { FileSystem } from '../../Library/Application/FileSystem';
import { FolderWalker } from '../../Library/Application/FolderWalker';
import { ReadablePaths } from '../../Library/Application/ReadablePath';

export interface ScannedClip {
    readonly path: string;
    readonly relative: string;
    readonly size: number;
}

export interface ClipFolderScan {
    readonly folder: string;
    readonly files: ScannedClip[];
    readonly truncated: boolean;
}

const frenchOrder = (a: ScannedClip, b: ScannedClip): number => a.relative.localeCompare(b.relative, 'fr', { numeric: true });

export class ClipFolderScanner {
    constructor(private readonly fileSystem: FileSystem) {}

    async scan(rawFolder: string, skipped: readonly string[]): Promise<ClipFolderScan> {
        const folder = await ReadablePaths.read(this.fileSystem, rawFolder);
        if (folder === null) {
            throw new PathNotFound(ReadablePaths.nameOf(rawFolder));
        }
        if (!folder.isDirectory) {
            throw new NotADirectory(folder.name);
        }
        const walk = await new FolderWalker(this.fileSystem).walk(folder.path, {
            maxDepth: CLIP_IMPORT_DEPTH + 1,
            maxEntries: CLIP_IMPORT_ENTRIES,
            skipped,
        });
        const videos = walk.entries.filter((entry) => !entry.isDirectory && FileTypes.of(entry.name, false).type === FileType.Video);
        const files = await Promise.all(
            videos.map(async (entry): Promise<ScannedClip | null> => {
                const file = await ReadablePaths.read(this.fileSystem, entry.path);
                return file === null || file.isDirectory || file.path !== LibraryPath.normalize(entry.path)
                    ? null
                    : { path: file.path, relative: entry.path.slice(folder.path.length + 1), size: file.sizeBytes };
            }),
        );
        return { folder: folder.path, files: files.filter((file) => file !== null).sort(frenchOrder), truncated: walk.truncated };
    }
}
