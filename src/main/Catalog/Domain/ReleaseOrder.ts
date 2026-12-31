import type { Release } from './Release';

function byCreation(a: Release, b: Release): number {
    return a.createdAt().epochMs() - b.createdAt().epochMs() || (a.id() < b.id() ? -1 : a.id() > b.id() ? 1 : 0);
}

function byDate(a: Release, b: Release): number {
    const left = a.releaseOn();
    const right = b.releaseOn();
    if (left === null || right === null) {
        return left === right ? byCreation(a, b) : left === null ? 1 : -1;
    }
    return left.equals(right) ? byCreation(a, b) : left.isBefore(right) ? -1 : 1;
}

function scheduled(releases: readonly Release[]): Release[] {
    return releases.filter((release) => release.releaseOn() !== null).sort(byDate);
}

export const ReleaseOrder = { byDate, scheduled };
