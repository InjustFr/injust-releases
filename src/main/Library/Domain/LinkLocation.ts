import type { Id } from '../../Shared/Domain/Id';
import { LibraryPath } from './LibraryPath';
import type { LibraryRoot } from './LibraryRoot';
import { LibraryRoots } from './LibraryRoots';

export type LinkLocation =
    | { readonly kind: 'rooted'; readonly rootId: Id<'LibraryRoot'>; readonly relativePath: string }
    | { readonly kind: 'absolute'; readonly absolutePath: string };

export const LinkLocation = {
    in(root: LibraryRoot, path: string): LinkLocation {
        return { kind: 'rooted', rootId: root.id(), relativePath: root.relativize(LibraryPath.normalize(path)) };
    },

    absolute(path: string): LinkLocation {
        const absolutePath = LibraryPath.normalize(path);
        if (!absolutePath.startsWith('/')) {
            throw new RangeError(`A link needs an absolute path: ${path}`);
        }
        return { kind: 'absolute', absolutePath };
    },

    of(path: string, roots: readonly LibraryRoot[]): LinkLocation {
        const root = LibraryRoots.containing(roots, LibraryPath.normalize(path));
        return root === null ? LinkLocation.absolute(path) : LinkLocation.in(root, path);
    },

    rooted(rootId: Id<'LibraryRoot'>, relativePath: string): LinkLocation {
        if (!LibraryPath.isSafeRelative(relativePath)) {
            throw new RangeError(`Unsafe relative path: ${relativePath}`);
        }
        return { kind: 'rooted', rootId, relativePath };
    },

    resolve(location: LinkLocation, roots: ReadonlyMap<string, LibraryRoot>): string {
        if (location.kind === 'absolute') {
            return location.absolutePath;
        }
        const root = roots.get(location.rootId);
        if (root === undefined) {
            throw new RangeError(`Unknown library folder ${location.rootId}`);
        }
        return root.resolve(location.relativePath);
    },

    equals(left: LinkLocation, right: LinkLocation): boolean {
        return LinkLocation.key(left) === LinkLocation.key(right);
    },

    key(location: LinkLocation): string {
        return location.kind === 'absolute' ? `\u0000${location.absolutePath}` : `${location.rootId}\u0000${location.relativePath}`;
    },
};
