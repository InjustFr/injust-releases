import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { RecordSacemDeclaration } from './RecordSacemDeclaration';

export class RecordSacemDeclarationHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: RecordSacemDeclaration): void {
        const now = this.today.now();
        const today = this.today.date();
        this.transaction.run(() => {
            const song = this.songs.get(command.songId);
            song.declareToSacem(command.on, today, now);
            this.songs.save(song);
        });
    }
}
