import { InvalidSong } from './InvalidSong';

export class InvalidDuration extends InvalidSong {
    constructor() {
        super('song.invalid_duration');
    }
}
