import { DomainException } from '../../Shared/Exception/DomainException';

export class ReleaseHasSingles extends DomainException {
    constructor(count: number) {
        super('release.has_singles', { count });
    }
}
