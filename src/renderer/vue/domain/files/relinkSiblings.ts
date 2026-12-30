import type { FileLinkView } from '../../../../contract/views';

export type SiblingCandidate = Pick<FileLinkView, 'id' | 'name' | 'absolutePath' | 'missing'>;

export interface SiblingRelink {
    linkId: string;
    name: string;
    path: string;
}

function folderOf(path: string): string {
    const slash = path.lastIndexOf('/');
    return slash <= 0 ? '/' : path.slice(0, slash);
}

function nameOf(path: string): string {
    return path.slice(path.lastIndexOf('/') + 1);
}

function inside(folder: string, name: string): string {
    return folder === '/' ? `/${name}` : `${folder}/${name}`;
}

export function relinkSiblings(fixed: SiblingCandidate, chosenPath: string, visible: readonly SiblingCandidate[]): SiblingRelink[] {
    const oldFolder = folderOf(fixed.absolutePath);
    const newFolder = folderOf(chosenPath);
    if (oldFolder === newFolder) {
        return [];
    }
    const seen = new Set<string>([fixed.id]);
    return visible.flatMap((file) => {
        if (!file.missing || seen.has(file.id) || folderOf(file.absolutePath) !== oldFolder) {
            return [];
        }
        seen.add(file.id);
        const name = nameOf(file.absolutePath);
        return [{ linkId: file.id, name: file.name, path: inside(newFolder, name) }];
    });
}
