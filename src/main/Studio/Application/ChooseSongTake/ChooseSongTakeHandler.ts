import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ChooseSongTake } from './ChooseSongTake';

export class ChooseSongTakeHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: ChooseSongTake): void {
        const now = this.today.now();
        this.transaction.run(() => {
            const song = this.songs.get(command.songId);
            if (song.judge(command.take, now)) {
                this.songs.save(song);
            }
        });
    }
}
