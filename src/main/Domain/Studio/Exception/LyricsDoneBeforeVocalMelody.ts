import { InvalidSong } from './InvalidSong';

export class LyricsDoneBeforeVocalMelody extends InvalidSong {
    constructor() {
        super('stage.lyrics_done_before_melody');
    }
}
