import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { UnshelveSong } from './UnshelveSong';

export class UnshelveSongHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: UnshelveSong): void {
        this.transaction.run(() => {
            const song = this.songs.get(command.id);
            song.unshelve(this.today.now());
            this.songs.save(song);
        });
    }
}
