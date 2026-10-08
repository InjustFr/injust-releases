import { DomainException } from '../../Shared/Exception/DomainException';

export class DuplicateUpc extends DomainException {
    constructor(upc: string, release: string) {
        super('release.duplicate_upc', { upc, release });
    }
}
