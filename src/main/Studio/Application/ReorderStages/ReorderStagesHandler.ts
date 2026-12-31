import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ReorderStages } from './ReorderStages';

export class ReorderStagesHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: ReorderStages): void {
        this.transaction.run(() => {
            const song = this.songs.get(command.songId);
            song.reorderStages(command.stageIds, this.today.now());
            this.songs.save(song);
        });
    }
}
