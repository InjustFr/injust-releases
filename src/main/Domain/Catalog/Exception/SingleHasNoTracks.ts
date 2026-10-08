import { InvalidRelease } from './InvalidRelease';

export class SingleHasNoTracks extends InvalidRelease {
    constructor(single: string) {
        super('release.single_has_no_tracks', { single });
    }
}
