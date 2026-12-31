import { InvalidRelease } from './InvalidRelease';

export class SameGenres extends InvalidRelease {
    constructor(genre: string) {
        super('release.same_genres', { genre });
    }
}
