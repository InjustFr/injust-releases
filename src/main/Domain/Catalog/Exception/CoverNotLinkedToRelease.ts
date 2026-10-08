import { InvalidRelease } from './InvalidRelease';

export class CoverNotLinkedToRelease extends InvalidRelease {
    constructor() {
        super('release.cover_not_linked');
    }
}
