import type { DayString, FileLinkView, ReleaseDetailView, ReleaseType, WarningView } from '../../../contract/views';
import { daysBetween } from '../dates/days';
import { minutesOf } from './durations';

export type FitLine =
    | { kind: 'fits'; type: ReleaseType; count: number; minutes: number }
    | { kind: 'unknown'; count: number; missing: number }
    | { kind: 'mismatch'; warning: WarningView }
    | null;

export type FitSource = Pick<ReleaseDetailView, 'type' | 'tracks' | 'durationSeconds' | 'durationsKnown' | 'warnings'>;

export function fitLine(release: FitSource): FitLine {
    const count = release.tracks.length;
    if (count === 0) {
        return null;
    }
    const mismatch = release.warnings.find((warning) => warning.code === 'type_mismatch');
    if (mismatch !== undefined) {
        return { kind: 'mismatch', warning: mismatch };
    }
    if (!release.durationsKnown || release.durationSeconds === null) {
        return { kind: 'unknown', count, missing: release.tracks.filter((track) => track.song.durationSeconds === null).length };
    }
    return { kind: 'fits', type: release.type, count, minutes: minutesOf(release.durationSeconds) };
}

export function mastersCount(release: Pick<ReleaseDetailView, 'tracks'>): { final: number; total: number } {
    return {
        final: release.tracks.filter((track) => track.song.hasFinalMaster).length,
        total: release.tracks.length,
    };
}

export type Gap = { kind: 'weeks'; count: number } | { kind: 'days'; count: number } | null;

const WEEK = 7;

export function gapBefore(day: DayString | null, parentDay: DayString | null): Gap {
    if (day === null || parentDay === null) {
        return null;
    }
    const days = daysBetween(day, parentDay);
    if (days <= 0) {
        return null;
    }
    return days % WEEK === 0 ? { kind: 'weeks', count: days / WEEK } : { kind: 'days', count: days };
}

export function folderOf(files: readonly FileLinkView[]): FileLinkView | null {
    const folders = files.filter((file) => file.kind === 'folder');
    return folders.find((file) => !file.missing) ?? folders[0] ?? null;
}

export type ArtworkState =
    | { kind: 'art'; cover: FileLinkView | null; linkId: string }
    | { kind: 'missing'; link: FileLinkView }
    | { kind: 'unsupported'; link: FileLinkView }
    | { kind: 'none' };

const isArtwork = (file: FileLinkView): boolean => file.kind === 'artwork' || file.kind === 'visual';

export function artworkState(release: Pick<ReleaseDetailView, 'coverLinkId' | 'files'>): ArtworkState {
    if (release.coverLinkId !== null) {
        return { kind: 'art', cover: release.files.find((file) => file.id === release.coverLinkId) ?? null, linkId: release.coverLinkId };
    }
    const missing = release.files.find((file) => file.kind === 'artwork' && file.missing);
    if (missing !== undefined) {
        return { kind: 'missing', link: missing };
    }
    const unsupported = release.files.find((file) => isArtwork(file) && file.fileType === 'image_other' && !file.missing);
    return unsupported === undefined ? { kind: 'none' } : { kind: 'unsupported', link: unsupported };
}

export const tracksLeftForSingles = (release: Pick<ReleaseDetailView, 'type' | 'tracks'>): number =>
    release.type === 'single' ? 0 : release.tracks.filter((track) => track.single === null).length;
