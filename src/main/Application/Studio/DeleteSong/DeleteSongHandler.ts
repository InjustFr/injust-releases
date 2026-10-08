import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { DeleteSong } from './DeleteSong';

export class DeleteSongHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly releases: ReleaseRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: DeleteSong): null {
        const now = this.today.now();
        this.transaction.run(() => {
            const song = this.songs.get(command.id);
            for (const release of this.releases.containing(song.id())) {
                release.removeTrack(song, now);
                this.releases.save(release);
            }
            this.songs.remove(song);
        });
        return null;
    }
}
