import type { LibraryRootView } from '../../../../contract/views';
import { ROOT_NAME_MAX } from '../forms/limits';

const parts = (path: string): string[] => path.split('/').filter((part) => part !== '');

export const baseName = (path: string): string => parts(path).at(-1) ?? '';

export const parentName = (path: string): string => parts(path).at(-2) ?? '';

const clip = (name: string): string => Array.from(name.trim()).slice(0, ROOT_NAME_MAX).join('').trim();

export function rootNameFor(path: string, taken: readonly string[], prefer: 'folder' | 'parent'): string {
    const used = new Set(taken.map((name) => name.trim().toLocaleLowerCase()));
    const free = (name: string): boolean => name !== '' && !used.has(name.toLocaleLowerCase());
    const folder = clip(baseName(path));
    const parent = clip(parentName(path));
    const candidates = prefer === 'parent' ? [parent, folder] : [folder, parent];
    const first = candidates.find(free);
    if (first !== undefined) {
        return first;
    }
    const base = candidates.find((name) => name !== '') ?? '';
    for (let n = 2; ; n += 1) {
        const suffix = ` ${String(n)}`;
        const name = `${clip(base).slice(0, ROOT_NAME_MAX - suffix.length)}${suffix}`;
        if (free(name)) {
            return name;
        }
    }
}

export function folderCrumbs(path: string, roots: readonly Pick<LibraryRootView, 'name' | 'path'>[]): string[] {
    const root = roots.find((candidate) => path === candidate.path || path.startsWith(`${candidate.path}/`));
    if (root === undefined) {
        return parts(path);
    }
    return [root.name, ...parts(path.slice(root.path.length))];
}

export function pathCrumbs(path: string, displayPath: string | null): string[] {
    return parts(displayPath ?? path).filter((part, index) => !(index === 0 && part === '~'));
}

export function missingRoots<R extends Pick<LibraryRootView, 'exists'>>(roots: readonly R[]): R[] {
    return roots.filter((root) => !root.exists);
}
