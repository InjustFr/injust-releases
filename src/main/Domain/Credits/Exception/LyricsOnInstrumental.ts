import { InvalidSongCredits } from './InvalidSongCredits';

export class LyricsOnInstrumental extends InvalidSongCredits {
    constructor(name: string) {
        super('credits.lyrics_on_instrumental', { name });
    }
}
