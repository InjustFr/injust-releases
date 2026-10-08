import { DomainException } from '../../Shared/Exception/DomainException';

export class InvalidUpc extends DomainException {
    constructor(upc: string) {
        super('release.invalid_upc', { upc });
    }
}
