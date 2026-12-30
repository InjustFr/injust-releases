import type { SongState, SongSummaryView } from '../../../../contract/views';

export interface Ink {
    ink: number;
    final: boolean;
}

export const inkOf = (song: { progress: number; state: SongState; hasFinalMaster: boolean }): Ink => ({
    ink: Math.min(1, Math.max(0, song.progress / 100)),
    final: song.state === 'finished' && song.hasFinalMaster,
});

export const releaseInk = (tracks: readonly { ink: number }[], out: boolean): number =>
    out ? 1 : tracks.length === 0 ? 0 : tracks.reduce((sum, track) => sum + track.ink, 0) / tracks.length;

export function releaseInks(
    songs: readonly Pick<SongSummaryView, 'progress' | 'state' | 'hasFinalMaster' | 'releases'>[],
    releases: readonly { id: string; out: boolean }[],
): Map<string, number> {
    const tracks = new Map<string, Ink[]>();
    for (const song of songs) {
        for (const release of song.releases) {
            tracks.set(release.id, [...(tracks.get(release.id) ?? []), inkOf(song)]);
        }
    }
    return new Map(releases.map((release) => [release.id, releaseInk(tracks.get(release.id) ?? [], release.out)]));
}
