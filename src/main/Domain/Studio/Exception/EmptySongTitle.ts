import { InvalidSong } from './InvalidSong';

export class EmptySongTitle extends InvalidSong {
    constructor() {
        super('song.empty_title');
    }
}
