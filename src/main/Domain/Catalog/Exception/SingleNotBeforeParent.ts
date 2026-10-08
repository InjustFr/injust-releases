import { DomainException } from '../../Shared/Exception/DomainException';

export class SingleNotBeforeParent extends DomainException {
    constructor(single: string, parent: string, day: string) {
        super('release.single_not_before_parent', { single, parent, day });
    }
}
