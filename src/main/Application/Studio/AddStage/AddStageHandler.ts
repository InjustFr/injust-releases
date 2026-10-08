import type { SongDetailView } from '../../../../contract/views';
import { newId } from '../../../Domain/Shared/Id';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ShowSongHandler } from '../ShowSong/ShowSongHandler';
import type { AddStage } from './AddStage';

export class AddStageHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSongHandler,
    ) {}

    handle(command: AddStage): Promise<SongDetailView> {
        this.transaction.run(() => {
            const song = this.songs.get(command.songId);
            song.addStage(newId<'Stage'>(), command.title, command.position, this.today.now());
            this.songs.save(song);
        });
        return this.show.handle(command.songId);
    }
}
