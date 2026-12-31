import type { SongDetailView } from '../../../../contract/views';
import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import type { DescribeStage } from './DescribeStage';

export class DescribeStageHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSongHandler,
    ) {}

    handle(command: DescribeStage): Promise<SongDetailView> {
        const song = this.transaction.run(() => {
            const owner = this.songs.getByStage(command.stageId);
            owner.describeStage(command.stageId, command.notes, this.today.now());
            this.songs.save(owner);
            return owner;
        });
        return this.show.handle(song.id());
    }
}
