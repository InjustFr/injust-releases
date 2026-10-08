import { InvalidRelease } from './InvalidRelease';

export class SingleNeedsItsSong extends InvalidRelease {
    constructor(single: string, parent: string) {
        super('track.single_needs_its_song', { single, parent });
    }
}
