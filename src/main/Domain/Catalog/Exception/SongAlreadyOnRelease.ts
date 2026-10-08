import { InvalidRelease } from './InvalidRelease';

export class SongAlreadyOnRelease extends InvalidRelease {
    constructor(song: string) {
        super('track.already_on_release', { song });
    }
}
