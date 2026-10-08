import { InvalidRelease } from './InvalidRelease';

export class ReleaseHasSingles extends InvalidRelease {
    constructor(count: number) {
        super('release.has_singles', { count });
    }
}
