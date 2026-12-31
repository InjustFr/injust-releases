import type { SongDetailView } from '../../../../contract/views';
import type { ReleaseRepository } from '../../Domain/ReleaseRepository';
import { SongOnUpcomingRelease } from '../../../Studio/Domain/Exception/SongOnUpcomingRelease';
import type { SongRepository } from '../../../Studio/Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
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
