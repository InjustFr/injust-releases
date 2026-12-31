import type { Id } from '../../../Shared/Domain/Id';
import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { RenameStage } from './RenameStage';

export class RenameStageHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: RenameStage): Id<'Song'> {
        const song = this.transaction.run(() => {
            const owner = this.songs.getByStage(command.stageId);
            owner.renameStage(command.stageId, command.title, this.today.now());
            this.songs.save(owner);
            return owner;
        });
        return song.id();
    }
}
