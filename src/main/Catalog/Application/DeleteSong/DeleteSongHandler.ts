import type { SongRepository } from '../../../Studio/Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { SongRemoval } from '../SongRemoval';
import type { DeleteSong } from './DeleteSong';

export class DeleteSongHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly removal: SongRemoval,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: DeleteSong): null {
        const now = this.today.now();
        this.transaction.run(() => {
            this.removal.remove(this.songs.get(command.id), now);
        });
        return null;
    }
}
