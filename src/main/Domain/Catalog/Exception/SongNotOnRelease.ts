import { InvalidRelease } from './InvalidRelease';

export class SongNotOnRelease extends InvalidRelease {
    constructor(song: string) {
        super('track.not_on_release', { song });
    }
}
