import { InvalidRelease } from './InvalidRelease';

export class EmptyReleaseTitle extends InvalidRelease {
    constructor() {
        super('release.empty_title');
    }
}
