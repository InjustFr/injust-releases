import { InvalidSong } from './InvalidSong';

export class PreviewOutOfRange extends InvalidSong {
    constructor(max: string) {
        super('song.preview_out_of_range', { max });
    }
}
