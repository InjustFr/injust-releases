import { InvalidRelease } from './InvalidRelease';

export class OnlySinglesHaveParents extends InvalidRelease {
    constructor() {
        super('release.only_singles_have_parents');
    }
}
