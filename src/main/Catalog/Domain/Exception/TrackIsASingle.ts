import { InvalidRelease } from './InvalidRelease';

export class TrackIsASingle extends InvalidRelease {
    constructor(song: string, single: string) {
        super('track.is_a_single', { song, single });
    }
}
