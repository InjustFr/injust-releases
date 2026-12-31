import type { SongDetailView } from '../../../../contract/views';
import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import type { CompleteSongStages } from './CompleteSongStages';

export class CompleteSongStagesHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSongHandler,
    ) {}

    handle(command: CompleteSongStages): Promise<SongDetailView> {
        this.transaction.run(() => {
            const song = this.songs.get(command.songId);
            song.completeAllStages(this.today.now());
            this.songs.save(song);
        });
        return this.show.handle(command.songId);
    }
}
