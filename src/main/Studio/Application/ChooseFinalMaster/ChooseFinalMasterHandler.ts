import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { SongLinks } from '../SongLinks';
import type { ChooseFinalMaster } from './ChooseFinalMaster';

export class ChooseFinalMasterHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly links: SongLinks,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: ChooseFinalMaster): void {
        this.transaction.run(() => {
            const song = this.songs.get(command.songId);
            song.chooseFinalMaster(command.linkId === null ? null : this.links.get(command.linkId), this.today.now());
            this.songs.save(song);
        });
    }
}
