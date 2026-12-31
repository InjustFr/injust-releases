import { InvalidSong } from './InvalidSong';

export class DuplicateIswc extends InvalidSong {
    constructor(iswc: string, song: string) {
        super('song.duplicate_iswc', { iswc, song });
    }
}
