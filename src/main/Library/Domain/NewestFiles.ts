import type { Instant } from '../../Shared/Domain/Instant';
import { LibraryPath } from './LibraryPath';

export const LOSSLESS_TIE_MS = 120_000;

const LOSSLESS: ReadonlySet<string> = new Set(['wav', 'aif', 'aiff', 'aifc', 'caf', 'flac']);

export interface DatedFile {
    readonly path: string;
    readonly name: string;
    readonly modifiedAt: Instant;
}

const newestFirst = (a: DatedFile, b: DatedFile): number =>
    b.modifiedAt.epochMs() - a.modifiedAt.epochMs() || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

export const NewestFiles = {
    isLossless(name: string): boolean {
        return LOSSLESS.has(LibraryPath.extension(name));
    },

    project<T extends DatedFile>(packages: readonly T[]): T | null {
        return [...packages].sort(newestFirst)[0] ?? null;
    },

    bounce<T extends DatedFile>(files: readonly T[]): T | null {
        const sorted = [...files].sort(newestFirst);
        const newest = sorted[0];
        if (newest === undefined) {
            return null;
        }
        const close = sorted.filter((file) => newest.modifiedAt.epochMs() - file.modifiedAt.epochMs() < LOSSLESS_TIE_MS);
        return close.find((file) => NewestFiles.isLossless(file.name)) ?? newest;
    },
};
