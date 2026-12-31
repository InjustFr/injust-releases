import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { CompleteSongStages } from './CompleteSongStages';

export class CompleteSongStagesHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: CompleteSongStages): void {
        this.transaction.run(() => {
            const song = this.songs.get(command.songId);
            song.completeAllStages(this.today.now());
            this.songs.save(song);
        });
    }
}
