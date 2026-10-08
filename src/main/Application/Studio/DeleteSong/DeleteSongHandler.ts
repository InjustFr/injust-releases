import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { SongTracklists } from '../SongTracklists';
import type { DeleteSong } from './DeleteSong';

export class DeleteSongHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly tracklists: SongTracklists,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: DeleteSong): null {
        const now = this.today.now();
        this.transaction.run(() => {
            const song = this.songs.get(command.id);
            this.tracklists.removeEverywhere(song.id(), now);
            this.songs.remove(song);
        });
        return null;
    }
}
