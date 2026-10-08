import { DomainException } from '../../Shared/Exception/DomainException';

export class EmptyRootName extends DomainException {
    constructor() {
        super('library.empty_name');
    }
}
