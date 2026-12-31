import type { SongDetailView } from '../../../../contract/views';
import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import type { SetStageStatus } from './SetStageStatus';

export class SetStageStatusHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSongHandler,
    ) {}

    handle(command: SetStageStatus): Promise<SongDetailView> {
        const song = this.transaction.run(() => {
            const owner = this.songs.getByStage(command.stageId);
            owner.setStageStatus(command.stageId, command.status, this.today.now());
            this.songs.save(owner);
            return owner;
        });
        return this.show.handle(song.id());
    }
}
