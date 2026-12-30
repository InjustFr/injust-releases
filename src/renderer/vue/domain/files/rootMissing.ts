import type { FileLinkView, LibraryRootView, LibraryView } from '../../../../contract/views';

export interface MissingRoot {
    readonly name: string;
    readonly path: string;
}

export type MissingRoots = ReadonlyMap<string, LibraryRootView>;

export function missingRootsOf(library: Pick<LibraryView, 'roots'> | null): MissingRoots {
    return new Map((library?.roots ?? []).filter((root) => !root.exists).map((root) => [root.id, root]));
}

export function missingRootOf(file: Pick<FileLinkView, 'root'>, roots: MissingRoots): MissingRoot | null {
    const root = file.root === null ? undefined : roots.get(file.root.id);
    return root === undefined ? null : { name: root.name, path: root.displayPath };
}
