import { FileTypes } from '../../Domain/Library/FileType';
import { LibraryPath } from '../../Domain/Library/LibraryPath';
import type { FileSystem } from './FileSystem';

export interface WalkEntry {
    readonly path: string;
    readonly name: string;
    readonly isDirectory: boolean;
    readonly depth: number;
}

export interface Walk {
    readonly entries: WalkEntry[];
    readonly truncated: boolean;
}

export interface WalkLimits {
    readonly maxDepth: number;
    readonly maxEntries: number;
    readonly skipped: readonly string[];
}

const byName = (a: { name: string }, b: { name: string }): number => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

export class FolderWalker {
    constructor(private readonly fileSystem: FileSystem) {}

    static isHidden(name: string): boolean {
        return name.startsWith('.');
    }

    async walk(root: string, limits: WalkLimits): Promise<Walk> {
        const entries: WalkEntry[] = [];
        const queue: { path: string; depth: number }[] = [{ path: root, depth: 0 }];
        for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
            const listing = await this.fileSystem.list(next.path);
            for (const item of (listing ?? []).sort(byName)) {
                const path = LibraryPath.join(next.path, item.name);
                if (FolderWalker.isHidden(item.name) || limits.skipped.some((skipped) => LibraryPath.isInside(path, skipped))) {
                    continue;
                }
                if (entries.length >= limits.maxEntries) {
                    return { entries, truncated: true };
                }
                const entry = { path, name: item.name, isDirectory: item.isDirectory, depth: next.depth + 1 };
                entries.push(entry);
                if (entry.isDirectory && entry.depth < limits.maxDepth && !FileTypes.isPackage(entry.name)) {
                    queue.push({ path, depth: entry.depth });
                }
            }
        }
        return { entries, truncated: false };
    }
}
