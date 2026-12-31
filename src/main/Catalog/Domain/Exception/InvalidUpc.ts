import { InvalidRelease } from './InvalidRelease';

export class InvalidUpc extends InvalidRelease {
    constructor(upc: string) {
        super('release.invalid_upc', { upc });
    }
}
