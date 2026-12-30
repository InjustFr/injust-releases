import type { SongDetailView } from '../../../../contract/views';
import type { FileLinkRepository } from '../../../Library/Domain/FileLinkRepository';
import { LinkLocation } from '../../../Library/Domain/LinkLocation';
import { LinkTargetType, type LinkTarget } from '../../../Library/Domain/LinkTarget';
import type { Id } from '../../../Shared/Domain/Id';
import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import type { RemoveStage } from './RemoveStage';

export class RemoveStageHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly links: FileLinkRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSongHandler,
    ) {}

    handle(command: RemoveStage): Promise<SongDetailView> {
        const song = this.transaction.run(() => {
            const owner = this.songs.getByStage(command.stageId);
            this.moveLinksToSong(command.stageId, { type: LinkTargetType.Song, id: owner.id() });
            owner.removeStage(command.stageId, this.today.now());
            this.songs.save(owner);
            return owner;
        });
        return this.show.handle(song.id());
    }

    private moveLinksToSong(stageId: Id<'Stage'>, song: LinkTarget): void {
        const onSong = new Set(this.links.ofTarget(song).map((link) => LinkLocation.key(link.location())));
        for (const link of this.links.ofTarget({ type: LinkTargetType.Stage, id: stageId })) {
            const key = LinkLocation.key(link.location());
            if (onSong.has(key)) {
                this.links.remove(link);
                continue;
            }
            link.retarget(song);
            this.links.save(link);
            onSong.add(key);
        }
    }
}
