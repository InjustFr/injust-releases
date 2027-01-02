import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ChooseSongCloseness } from './ChooseSongCloseness';

export class ChooseSongClosenessHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: ChooseSongCloseness): void {
        const now = this.today.now();
        this.transaction.run(() => {
            const song = this.songs.get(command.songId);
            if (song.gauge(command.closeness, now)) {
                this.songs.save(song);
            }
        });
    }
}
