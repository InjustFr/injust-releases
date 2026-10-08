import type { ReleaseRepository } from '../../Domain/Catalog/ReleaseRepository';
import type { Instant } from '../../Domain/Shared/Instant';
import type { Song } from '../../Domain/Studio/Song';
import type { SongRepository } from '../../Domain/Studio/SongRepository';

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
