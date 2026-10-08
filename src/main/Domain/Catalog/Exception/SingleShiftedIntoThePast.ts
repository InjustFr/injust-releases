import { InvalidRelease } from './InvalidRelease';

export class SingleShiftedIntoThePast extends InvalidRelease {
    constructor(single: string, day: string) {
        super('release.single_shifted_into_past', { single, day });
    }
}
