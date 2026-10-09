import { InvalidSong } from './InvalidSong';

export class InvalidIswc extends InvalidSong {
    constructor(iswc: string) {
        super('song.invalid_iswc', { iswc });
    }
}
