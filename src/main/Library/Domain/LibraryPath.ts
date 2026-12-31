export const LibraryPath = {
    normalize(path: string): string {
        const normalized = path.normalize('NFC');
        return normalized.length > 1 ? normalized.replace(/\/+$/u, '') : normalized;
    },

    isInside(path: string, folder: string): boolean {
        return path === folder || path.startsWith(folder === '/' ? '/' : `${folder}/`);
    },

    overlaps(left: string, right: string): boolean {
        return LibraryPath.isInside(left, right) || LibraryPath.isInside(right, left);
    },

    relative(path: string, folder: string): string {
        if (!LibraryPath.isInside(path, folder)) {
            throw new RangeError(`${path} is not inside ${folder}`);
        }
        if (path === folder) {
            return '.';
        }
        return path.slice(folder === '/' ? 1 : folder.length + 1);
    },

    isSafeRelative(relativePath: string): boolean {
        if (relativePath === '.') {
            return true;
        }
        if (relativePath === '' || relativePath.startsWith('/') || relativePath.includes('\0')) {
            return false;
        }
        return relativePath.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..');
    },

    resolve(rootPath: string, relativePath: string): string {
        if (!LibraryPath.isSafeRelative(relativePath)) {
            throw new RangeError(`Unsafe relative path: ${relativePath}`);
        }
        if (relativePath === '.') {
            return rootPath;
        }
        return rootPath === '/' ? `/${relativePath}` : `${rootPath}/${relativePath}`;
    },

    baseName(path: string): string {
        const trimmed = path.length > 1 ? path.replace(/\/+$/u, '') : path;
        return trimmed.slice(trimmed.lastIndexOf('/') + 1);
    },

    parent(path: string): string {
        const trimmed = path.length > 1 ? path.replace(/\/+$/u, '') : path;
        const slash = trimmed.lastIndexOf('/');
        return slash <= 0 ? '/' : trimmed.slice(0, slash);
    },

    join(folder: string, name: string): string {
        return folder === '/' ? `/${name}` : `${folder}/${name}`;
    },

    extension(name: string): string {
        const base = LibraryPath.baseName(name);
        const dot = base.lastIndexOf('.');
        return dot <= 0 ? '' : base.slice(dot + 1).toLowerCase();
    },

    stem(name: string): string {
        const base = LibraryPath.baseName(name);
        const dot = base.lastIndexOf('.');
        return dot <= 0 ? base : base.slice(0, dot);
    },

    folders(path: string): string[] {
        return LibraryPath.parent(path)
            .split('/')
            .filter((segment) => segment !== '');
    },

    display(path: string, home: string): string {
        const normalizedHome = LibraryPath.normalize(home);
        if (normalizedHome === '/' || !LibraryPath.isInside(path, normalizedHome)) {
            return path;
        }
        return path === normalizedHome ? '~' : `~${path.slice(normalizedHome.length)}`;
    },
};
