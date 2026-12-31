import { InvalidSong } from './InvalidSong';

export class UnknownMusicalKey extends InvalidSong {
    constructor(key: string) {
        super('song.unknown_key', { key });
    }
}
