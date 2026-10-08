import { DomainException } from '../../Shared/Exception/DomainException';

export class InvalidVersion extends DomainException {
    constructor() {
        super('file.invalid_version');
    }
}
