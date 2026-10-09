import { InvalidSong } from './InvalidSong';

export class InstrumentalHasLyrics extends InvalidSong {
    constructor() {
        super('song.instrumental_has_lyrics');
    }
}
