import type { ReleaseType, Tone } from '../../../contract/views';
import type { Day } from '../../Domain/Shared/Day';
import type { Id } from '../../Domain/Shared/Id';

export interface ReleaseOfSong {
    id: string;
    title: string;
    type: ReleaseType;
    tone: Tone;
    releaseOn: Day | null;
}

export interface SongReleases {
    of(songId: Id<'Song'>): ReleaseOfSong[];
    bySong(): ReadonlyMap<string, ReleaseOfSong[]>;
}

export function isOut(release: ReleaseOfSong, today: Day): boolean {
    return release.releaseOn !== null && !release.releaseOn.isAfter(today);
}
