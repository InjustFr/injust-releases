import { Lyrics } from '../../Domain/Lyrics';
import type { SongRepository } from '../../Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { EditSongLyrics } from './EditSongLyrics';

export class EditSongLyricsHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(command: EditSongLyrics): void {
        const lyrics = Lyrics.of(command.lyrics);
        const now = this.today.now();
        this.transaction.run(() => {
            const song = this.songs.get(command.songId);
            song.writeLyrics(lyrics, now);
            this.songs.save(song);
        });
    }
}
