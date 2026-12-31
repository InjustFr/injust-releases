import type { Id } from '../../../Shared/Domain/Id';
import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { SetStageStatus } from './SetStageStatus';

export class SetStageStatusHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: SetStageStatus): Id<'Song'> {
        const song = this.transaction.run(() => {
            const owner = this.songs.getByStage(command.stageId);
            owner.setStageStatus(command.stageId, command.status, this.today.now());
            this.songs.save(owner);
            return owner;
        });
        return song.id();
    }
}
