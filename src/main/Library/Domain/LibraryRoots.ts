import { DuplicateRootName } from './Exception/DuplicateRootName';
import { DuplicateRootPath } from './Exception/DuplicateRootPath';
import { NestedLibraryRoot } from './Exception/NestedLibraryRoot';
import { LibraryPath } from './LibraryPath';
import { LibraryRoot } from './LibraryRoot';

const others = (roots: readonly LibraryRoot[], except: LibraryRoot | null): LibraryRoot[] =>
    roots.filter((root) => root.id() !== except?.id());

const nameKey = (name: string): string => name.normalize('NFC').toLowerCase();

export const LibraryRoots = {
    ensureName(roots: readonly LibraryRoot[], rawName: string, except: LibraryRoot | null = null): void {
        const name = LibraryRoot.normalizeName(rawName);
        if (others(roots, except).some((root) => nameKey(root.name()) === nameKey(name))) {
            throw new DuplicateRootName(name);
        }
    },

    ensurePath(roots: readonly LibraryRoot[], path: string, except: LibraryRoot | null = null): void {
        const candidates = others(roots, except);
        const same = candidates.find((root) => root.path() === path);
        if (same !== undefined) {
            throw new DuplicateRootPath(path);
        }
        const overlapping = candidates.find((root) => LibraryPath.overlaps(root.path(), path));
        if (overlapping !== undefined) {
            throw new NestedLibraryRoot(overlapping.name());
        }
    },

    containing(roots: readonly LibraryRoot[], path: string): LibraryRoot | null {
        return roots.find((root) => root.contains(path)) ?? null;
    },

    nextPosition(roots: readonly LibraryRoot[]): number {
        return roots.reduce((next, root) => Math.max(next, root.position() + 1), 0);
    },

    ordered(roots: readonly LibraryRoot[]): LibraryRoot[] {
        return [...roots].sort((a, b) => a.position() - b.position() || (a.id() < b.id() ? -1 : a.id() > b.id() ? 1 : 0));
    },
};
