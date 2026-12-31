import type { ReleaseRepository } from '../Domain/ReleaseRepository';
import type { Instant } from '../../Shared/Domain/Instant';
import type { Song } from '../../Studio/Domain/Song';
import type { SongRepository } from '../../Studio/Domain/SongRepository';

export class SongRemoval {
    constructor(
        private readonly songs: SongRepository,
        private readonly releases: ReleaseRepository,
    ) {}

    remove(song: Song, now: Instant): void {
        for (const release of this.releases.containing(song.id())) {
            release.removeTrack(song, now);
            this.releases.save(release);
        }
        this.songs.remove(song);
    }
}
