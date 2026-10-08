import { LibraryPath } from '../../Domain/Library/LibraryPath';
import type { Instant } from '../../Domain/Shared/Instant';
import type { FileSystem } from './FileSystem';

export interface ReadablePath {
    readonly path: string;
    readonly name: string;
    readonly isDirectory: boolean;
    readonly sizeBytes: number;
    readonly modifiedAt: Instant;
}

export const ReadablePaths = {
    async read(fileSystem: FileSystem, raw: string): Promise<ReadablePath | null> {
        const path = await fileSystem.canonical(raw);
        if (path === null) {
            return null;
        }
        const facts = await fileSystem.stat(path);
        if (facts === null) {
            return null;
        }
        return { path, name: LibraryPath.baseName(path), ...facts };
    },

    nameOf(raw: string): string {
        return LibraryPath.baseName(LibraryPath.normalize(raw));
    },
};
