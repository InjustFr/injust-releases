import { NotADirectory } from '../../Library/Domain/Exception/NotADirectory';
import { FileType, FileTypes } from '../../Library/Domain/FileType';
import { LibraryPath } from '../../Library/Domain/LibraryPath';
import { NewestFiles, type DatedFile } from '../../Library/Domain/NewestFiles';
import { SongFolderClassifier, type SongFolderScan } from '../../Library/Domain/SongFolderClassifier';
import type { FileProbe } from '../../Library/Application/FileProbe';
import type { DirectoryEntry, FileSystem } from '../../Library/Application/FileSystem';
import { FolderWalker } from '../../Library/Application/FolderWalker';
import { ReadablePaths } from '../../Library/Application/ReadablePath';

export const IMPORT_MAX_FOLDERS = 500;

const PROJECT_EXTENSION = 'logicx';
const PROJECT_MARKER = '.musicapps-project-folder';
const BOUNCES = 'bounces';

export interface ScannedFolder extends SongFolderScan {
    readonly project: DatedFile | null;
    readonly bounce: DatedFile | null;
}

export interface FolderScan {
    readonly folder: string;
    readonly folders: ScannedFolder[];
    readonly truncated: boolean;
}

const frenchOrder = (a: { name: string }, b: { name: string }): number => a.name.localeCompare(b.name, 'fr', { numeric: true });

const isAudio = (entry: DirectoryEntry): boolean => !entry.isDirectory && FileTypes.of(entry.name, false).type === FileType.Audio;

const isProject = (entry: DirectoryEntry): boolean => entry.isDirectory && LibraryPath.extension(entry.name) === PROJECT_EXTENSION;

export class SongFolderScanner {
    constructor(
        private readonly fileSystem: FileSystem,
        private readonly probe: FileProbe,
    ) {}

    async scan(rawFolder: string, skipped: readonly string[]): Promise<FolderScan> {
        const folder = await ReadablePaths.read(this.fileSystem, rawFolder);
        if (folder?.isDirectory !== true) {
            throw new NotADirectory(ReadablePaths.nameOf(rawFolder));
        }
        const entries = (await this.fileSystem.list(folder.path)) ?? [];
        const subfolders = entries
            .filter((entry) => entry.isDirectory && !FolderWalker.isHidden(entry.name) && !FileTypes.isPackage(entry.name))
            .map((entry) => ({ name: entry.name, path: LibraryPath.join(folder.path, entry.name) }))
            .filter((entry) => !skipped.some((path) => LibraryPath.isInside(entry.path, path)))
            .sort(frenchOrder);
        const kept = subfolders.slice(0, IMPORT_MAX_FOLDERS);
        return {
            folder: folder.path,
            folders: await Promise.all(kept.map((entry) => this.scanFolder(entry.name, entry.path))),
            truncated: subfolders.length > kept.length,
        };
    }

    private async scanFolder(name: string, path: string): Promise<ScannedFolder> {
        const entries = await this.fileSystem.list(path);
        if (entries === null) {
            return {
                name,
                path,
                readable: false,
                hasProject: false,
                hasMarker: false,
                hasAudio: false,
                songFolders: 0,
                projectPath: null,
                project: null,
                bounce: null,
            };
        }
        const projects = await this.dated(path, entries.filter(isProject));
        const bouncesFolder = entries.find((entry) => entry.isDirectory && entry.name.toLowerCase() === BOUNCES);
        const bouncePath = bouncesFolder === undefined ? null : LibraryPath.join(path, bouncesFolder.name);
        const bounced = bouncePath === null ? [] : ((await this.fileSystem.list(bouncePath)) ?? []).filter(isAudio);
        const loose = entries.filter(isAudio);
        const bounces = bouncePath !== null && bounced.length > 0 ? await this.dated(bouncePath, bounced) : await this.dated(path, loose);
        const project = NewestFiles.project(projects);
        const scan = {
            name,
            path,
            readable: true,
            hasProject: projects.length > 0,
            hasMarker: entries.some((entry) => !entry.isDirectory && entry.name === PROJECT_MARKER),
            hasAudio: bounces.length > 0,
            songFolders: 0,
            projectPath: project?.path ?? null,
            project,
            bounce: NewestFiles.bounce(bounces),
        };
        if (SongFolderClassifier.isSongFolder(scan)) {
            return scan;
        }
        return { ...scan, songFolders: await this.countSongFolders(path, entries) };
    }

    private async countSongFolders(path: string, entries: readonly DirectoryEntry[]): Promise<number> {
        const children = entries.filter(
            (entry) => entry.isDirectory && !FolderWalker.isHidden(entry.name) && !FileTypes.isPackage(entry.name),
        );
        const songs = await Promise.all(
            children.map(async (child) => {
                const listing = (await this.fileSystem.list(LibraryPath.join(path, child.name))) ?? [];
                return listing.some(
                    (entry) =>
                        isProject(entry) ||
                        isAudio(entry) ||
                        (!entry.isDirectory && entry.name === PROJECT_MARKER) ||
                        (entry.isDirectory && entry.name.toLowerCase() === BOUNCES),
                );
            }),
        );
        return songs.filter(Boolean).length;
    }

    private async dated(folder: string, entries: readonly DirectoryEntry[]): Promise<DatedFile[]> {
        const files = await Promise.all(
            entries.map(async (entry) => {
                const path = LibraryPath.join(folder, entry.name);
                const facts = await this.probe.facts(path);
                return facts.modifiedAt === null ? null : { path, name: entry.name, modifiedAt: facts.modifiedAt };
            }),
        );
        return files.filter((file) => file !== null);
    }
}
