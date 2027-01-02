import type { FileLinkView, SongDetailView, SongSummaryView } from '../../../../contract/views';
import { everySongFile } from './files';

export function reviewOrder(songs: readonly Pick<SongSummaryView, 'id' | 'state' | 'take' | 'createdAt'>[]): string[] {
    return songs
        .filter((song) => song.state === 'idea')
        .sort((a, b) => Number(a.take !== null) - Number(b.take !== null) || b.createdAt.localeCompare(a.createdAt))
        .map((song) => song.id);
}

export type ReviewSound =
    | { kind: 'play'; file: FileLinkView }
    | { kind: 'none' | 'unplayable' | 'missing'; unplayable: FileLinkView | null; project: FileLinkView | null };

const newest = (a: FileLinkView, b: FileLinkView): number =>
    (b.modifiedAt ?? '').localeCompare(a.modifiedAt ?? '') || b.addedAt.localeCompare(a.addedAt);

export function reviewSound(song: Pick<SongDetailView, 'masters' | 'files' | 'stages'>): ReviewSound {
    const files = everySongFile(song)
        .map((entry) => entry.file)
        .sort(newest);
    const bounces = files.filter((file) => file.kind === 'master' || file.kind === 'mix' || file.kind === 'demo');
    const present = bounces.filter((file) => !file.missing);
    const playable = present.find((file) => file.playable);
    if (playable !== undefined) {
        return { kind: 'play', file: playable };
    }
    return {
        kind: bounces.length === 0 ? 'none' : present.length === 0 ? 'missing' : 'unplayable',
        unplayable: present.find((file) => file.openable) ?? null,
        project: files.find((file) => file.kind === 'logic_project' && !file.missing && file.openable) ?? null,
    };
}
