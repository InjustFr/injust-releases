import { InvalidSong } from './InvalidSong';

export class UnknownLanguage extends InvalidSong {
    constructor(language: string) {
        super('song.unknown_language', { language });
    }
}
