import { InvalidRelease } from './InvalidRelease';

export class CoverMustBeAnImage extends InvalidRelease {
    constructor() {
        super('release.cover_not_image');
    }
}
