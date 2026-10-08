import { InvalidRelease } from './InvalidRelease';

export class SingleNotBeforeParent extends InvalidRelease {
    constructor(single: string, parent: string, day: string) {
        super('release.single_not_before_parent', { single, parent, day });
    }
}
