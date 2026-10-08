import type { SongDetailView } from '../../../../contract/views';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { SongLinks } from '../SongLinks';
import type { ShowSongHandler } from '../ShowSong/ShowSongHandler';
import type { RemoveStage } from './RemoveStage';

export class RemoveStageHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly links: SongLinks,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSongHandler,
    ) {}

    handle(command: RemoveStage): Promise<SongDetailView> {
        const song = this.transaction.run(() => {
            const owner = this.songs.getByStage(command.stageId);
            this.links.moveToSong(command.stageId, owner.id());
            owner.removeStage(command.stageId, this.today.now());
            this.songs.save(owner);
            return owner;
        });
        return this.show.handle(song.id());
    }
}
