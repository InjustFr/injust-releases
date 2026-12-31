import { InvalidSong } from './InvalidSong';

export class DuplicateIsrc extends InvalidSong {
    constructor(isrc: string, song: string) {
        super('song.duplicate_isrc', { isrc, song });
    }
}
