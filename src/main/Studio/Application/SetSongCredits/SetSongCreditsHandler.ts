import type { SongDetailView } from '../../../../contract/views';
import type { ContributorRepository } from '../../../Credits/Domain/ContributorRepository';
import { SongCredits } from '../../../Credits/Domain/SongCredits';
import type { SongCreditsRepository } from '../../../Credits/Domain/SongCreditsRepository';
import type { SongRepository } from '../../Domain/SongRepository';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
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
