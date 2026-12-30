import type { DayString, ReleaseType } from '../../../../contract/views';

export interface ShelfRelease {
    type: ReleaseType;
    releaseOn: DayString | null;
    out: boolean;
}

export interface Shelf<R extends ShelfRelease> {
    coming: R[];
    out: R[];
    todayRule: boolean;
}

const rank = (release: ShelfRelease): number => (release.releaseOn === null ? 0 : release.out ? 2 : 1);

const latestFirst = (a: ShelfRelease, b: ShelfRelease): number => {
    const left = a.releaseOn ?? '';
    const right = b.releaseOn ?? '';
    return left < right ? 1 : left > right ? -1 : 0;
};

export function shelfOrder<R extends ShelfRelease>(releases: readonly R[]): R[] {
    return releases
        .map((release, index) => ({ release, index }))
        .sort((a, b) => rank(a.release) - rank(b.release) || latestFirst(a.release, b.release) || a.index - b.index)
        .map(({ release }) => release);
}

function shelf<R extends ShelfRelease>(releases: readonly R[]): Shelf<R> {
    const ordered = shelfOrder(releases);
    const coming = ordered.filter((release) => !release.out);
    const out = ordered.filter((release) => release.out);
    return { coming, out, todayRule: coming.length > 0 && out.length > 0 };
}

export function shelvesOf<R extends ShelfRelease>(releases: readonly R[]): { collections: Shelf<R>; singles: Shelf<R> } {
    return {
        collections: shelf(releases.filter((release) => release.type !== 'single')),
        singles: shelf(releases.filter((release) => release.type === 'single')),
    };
}

export function comingOut<R extends ShelfRelease>(releases: readonly R[], max: number): { shown: R[]; more: boolean } {
    const scheduled = releases.filter((release) => !release.out && release.releaseOn !== null).sort((a, b) => -latestFirst(a, b));
    return { shown: scheduled.slice(0, max), more: scheduled.length > max };
}

export function shelfCounts(releases: readonly ShelfRelease[]): { coming: number; out: number } {
    const out = releases.filter((release) => release.out).length;
    return { coming: releases.length - out, out };
}
