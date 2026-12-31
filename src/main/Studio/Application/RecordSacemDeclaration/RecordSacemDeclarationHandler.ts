import type { SongDetailView } from '../../../../contract/views';
import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import type { RecordSacemDeclaration } from './RecordSacemDeclaration';

export class RecordSacemDeclarationHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSongHandler,
    ) {}

    handle(command: RecordSacemDeclaration): Promise<SongDetailView> {
        const now = this.today.now();
        const today = this.today.date();
        this.transaction.run(() => {
            const song = this.songs.get(command.songId);
            song.declareToSacem(command.on, today, now);
            this.songs.save(song);
        });
        return this.show.handle(command.songId);
    }
}
