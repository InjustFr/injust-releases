import { readdir, realpath, stat } from 'node:fs/promises';
import type { DirectoryEntry, FileSystem, PathFacts } from '../../Application/Library/FileSystem';
import { LibraryPath } from '../../Domain/Library/LibraryPath';
import { Instant } from '../../Domain/Shared/Instant';

export class NodeFileSystem implements FileSystem {
    async canonical(path: string): Promise<string | null> {
        try {
            return LibraryPath.normalize(await realpath(path));
        } catch {
            return null;
        }
    }

    async stat(path: string): Promise<PathFacts | null> {
        try {
            const facts = await stat(path);
            return { isDirectory: facts.isDirectory(), sizeBytes: facts.size, modifiedAt: Instant.ofEpochMs(facts.mtimeMs) };
        } catch {
            return null;
        }
    }

    async list(directory: string): Promise<DirectoryEntry[] | null> {
        try {
            const entries = await readdir(directory, { withFileTypes: true });
            return entries.map((entry) => ({ name: entry.name.normalize('NFC'), isDirectory: entry.isDirectory() }));
        } catch {
            return null;
        }
    }
}
