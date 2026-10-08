export const LibraryPath = {
    normalize(path: string): string {
        const normalized = path.normalize('NFC');
        return normalized.length > 1 ? normalized.replace(/\/+$/u, '') : normalized;
    },

    isInside(path: string, folder: string): boolean {
        return path === folder || path.startsWith(folder === '/' ? '/' : `${folder}/`);
    },

    resolve(rootPath: string, relativePath: string): string {
        if (relativePath === '.') {
            return rootPath;
        }
        return rootPath === '/' ? `/${relativePath}` : `${rootPath}/${relativePath}`;
    },

    display(path: string, home: string): string {
        const normalizedHome = LibraryPath.normalize(home);
        if (normalizedHome === '/' || !LibraryPath.isInside(path, normalizedHome)) {
            return path;
        }
        return path === normalizedHome ? '~' : `~${path.slice(normalizedHome.length)}`;
    },
};
