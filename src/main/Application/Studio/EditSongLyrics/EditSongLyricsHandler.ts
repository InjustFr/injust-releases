import type { SongDetailView } from '../../../../contract/views';
import { Lyrics } from '../../../Domain/Studio/Lyrics';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ShowSongHandler } from '../ShowSong/ShowSongHandler';
import type { EditSongLyrics } from './EditSongLyrics';

export class EditSongLyricsHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowSongHandler,
    ) {}

    handle(command: EditSongLyrics): Promise<SongDetailView> {
        const lyrics = Lyrics.of(command.lyrics);
        const now = this.today.now();
        this.transaction.run(() => {
            const song = this.songs.get(command.songId);
            song.writeLyrics(lyrics, now);
            this.songs.save(song);
        });
        return this.show.handle(command.songId);
    }
}
