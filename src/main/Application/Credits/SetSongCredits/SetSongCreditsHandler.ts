import type { SongDetailView } from '../../../../contract/views';
import type { ContributorRepository } from '../../../Domain/Credits/ContributorRepository';
import { SongCredits } from '../../../Domain/Credits/SongCredits';
import type { SongCreditsRepository } from '../../../Domain/Credits/SongCreditsRepository';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Transaction } from '../../Transaction';
import type { ShowSongHandler } from '../../Studio/ShowSong/ShowSongHandler';
import type { SetSongCredits } from './SetSongCredits';

export class SetSongCreditsHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly contributors: ContributorRepository,
        private readonly credits: SongCreditsRepository,
        private readonly transaction: Transaction,
        private readonly show: ShowSongHandler,
    ) {}

    handle(command: SetSongCredits): Promise<SongDetailView> {
        this.transaction.run(() => {
            const song = this.songs.get(command.songId);
            const people = new Map(this.contributors.all().map((contributor) => [contributor.id(), contributor]));
            this.credits.save(
                SongCredits.of(song.id(), command.writers, command.credits, { instrumental: song.metadata().isInstrumental(), people }),
            );
        });
        return this.show.handle(command.songId);
    }
}
