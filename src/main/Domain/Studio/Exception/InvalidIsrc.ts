import { InvalidSong } from './InvalidSong';

export class InvalidIsrc extends InvalidSong {
    constructor(isrc: string) {
        super('song.invalid_isrc', { isrc });
    }
}
