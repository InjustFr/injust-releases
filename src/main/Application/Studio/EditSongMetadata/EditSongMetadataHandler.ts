import type { SongDetailView } from '../../../../contract/views';
import type { SongCreditsRepository } from '../../../Domain/Credits/SongCreditsRepository';
import { DuplicateIswc } from '../../../Domain/Studio/Exception/DuplicateIswc';
import { InstrumentalHasLyrics } from '../../../Domain/Studio/Exception/InstrumentalHasLyrics';
import { SongMetadata } from '../../../Domain/Studio/SongMetadata';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ShowSongHandler } from '../ShowSong/ShowSongHandler';
import type { EditSongMetadata } from './EditSongMetadata';

export class EditSongMetadataHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly credits: SongCreditsRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSongHandler,
    ) {}

    handle(command: EditSongMetadata): Promise<SongDetailView> {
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
        return this.show.handle(command.songId);
    }
}
