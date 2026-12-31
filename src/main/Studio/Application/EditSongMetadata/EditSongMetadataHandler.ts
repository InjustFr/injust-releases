import type { SongCreditsRepository } from '../../../Credits/Domain/SongCreditsRepository';
import { DuplicateIswc } from '../../Domain/Exception/DuplicateIswc';
import { InstrumentalHasLyrics } from '../../Domain/Exception/InstrumentalHasLyrics';
import { SongMetadata } from '../../Domain/SongMetadata';
import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { EditSongMetadata } from './EditSongMetadata';

export class EditSongMetadataHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly credits: SongCreditsRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: EditSongMetadata): void {
        const now = this.today.now();
        this.transaction.run(() => {
            const song = this.songs.get(command.songId);
            const metadata = SongMetadata.of(command, song.traits().durationSeconds);
            const iswc = metadata.iswc();
            const holder = iswc === null ? null : this.songs.byIswc(iswc);
            if (iswc !== null && holder !== null && holder.id() !== song.id()) {
                throw new DuplicateIswc(iswc.display(), holder.title());
            }
            if (metadata.isInstrumental() && this.credits.of(song.id()).lyricists().length > 0) {
                throw new InstrumentalHasLyrics();
            }
            song.annotate(metadata, now);
            this.songs.save(song);
        });
    }
}
