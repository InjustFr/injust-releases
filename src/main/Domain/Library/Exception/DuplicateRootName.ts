import { DomainException } from '../../Shared/Exception/DomainException';

export class DuplicateRootName extends DomainException {
    constructor(name: string) {
        super('library.duplicate_name', { name });
    }
}
