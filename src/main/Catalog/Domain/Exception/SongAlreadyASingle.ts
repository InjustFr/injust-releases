import { InvalidRelease } from './InvalidRelease';

export class SongAlreadyASingle extends InvalidRelease {
    constructor(song: string) {
        super('release.song_already_single', { song });
    }
}
