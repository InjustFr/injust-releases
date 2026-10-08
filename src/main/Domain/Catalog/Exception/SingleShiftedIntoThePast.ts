import { DomainException } from '../../Shared/Exception/DomainException';

export class SingleShiftedIntoThePast extends DomainException {
    constructor(single: string, day: string) {
        super('release.single_shifted_into_past', { single, day });
    }
}
