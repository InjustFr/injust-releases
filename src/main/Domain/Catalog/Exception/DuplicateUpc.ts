import { InvalidRelease } from './InvalidRelease';

export class DuplicateUpc extends InvalidRelease {
    constructor(upc: string, release: string) {
        super('release.duplicate_upc', { upc, release });
    }
}
