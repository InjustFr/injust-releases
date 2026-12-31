import type { SongDetailView } from '../../../../contract/views';
import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { SongLinks } from '../SongLinks';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import type { ChooseFinalMaster } from './ChooseFinalMaster';

export class ChooseFinalMasterHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly links: SongLinks,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSongHandler,
    ) {}

    handle(command: ChooseFinalMaster): Promise<SongDetailView> {
        this.transaction.run(() => {
            const song = this.songs.get(command.songId);
            song.chooseFinalMaster(command.linkId === null ? null : this.links.get(command.linkId), this.today.now());
            this.songs.save(song);
        });
        return this.show.handle(command.songId);
    }
}
