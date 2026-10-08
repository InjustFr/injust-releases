import type { SongDetailView } from '../../../../contract/views';
import type { ReleaseRepository } from '../../../Domain/Catalog/ReleaseRepository';
import { SongOnUpcomingRelease } from '../../../Domain/Studio/Exception/SongOnUpcomingRelease';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ShowSongHandler } from '../ShowSong/ShowSongHandler';
import type { ShelveSong } from './ShelveSong';

export class ShelveSongHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly releases: ReleaseRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSongHandler,
    ) {}

    handle(command: ShelveSong): Promise<SongDetailView> {
        const today = this.today.date();
        this.transaction.run(() => {
            const song = this.songs.get(command.id);
            const upcoming = this.releases.containing(song.id()).find((release) => !release.isOut(today));
            if (upcoming !== undefined) {
                throw new SongOnUpcomingRelease(upcoming.title());
            }
            song.shelve(this.today.now());
            this.songs.save(song);
        });
        return this.show.handle(command.id);
    }
}
