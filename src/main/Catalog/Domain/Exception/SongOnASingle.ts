import { InvalidRelease } from './InvalidRelease';

export class SongOnASingle extends InvalidRelease {
    constructor(song: string) {
        super('release.song_on_single', { song });
    }
}
