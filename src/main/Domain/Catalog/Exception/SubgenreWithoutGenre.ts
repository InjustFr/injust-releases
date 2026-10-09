import { InvalidRelease } from './InvalidRelease';

export class SubgenreWithoutGenre extends InvalidRelease {
    constructor() {
        super('release.subgenre_without_genre');
    }
}
