import { InvalidSong } from './InvalidSong';

export class InvalidBpm extends InvalidSong {
    constructor(bpm: number) {
        super('song.invalid_bpm', { bpm });
    }
}
