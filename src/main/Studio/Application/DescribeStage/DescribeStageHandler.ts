import type { Id } from '../../../Shared/Domain/Id';
import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { DescribeStage } from './DescribeStage';

export class DescribeStageHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: DescribeStage): Id<'Song'> {
        const song = this.transaction.run(() => {
            const owner = this.songs.getByStage(command.stageId);
            owner.describeStage(command.stageId, command.notes, this.today.now());
            this.songs.save(owner);
            return owner;
        });
        return song.id();
    }
}
