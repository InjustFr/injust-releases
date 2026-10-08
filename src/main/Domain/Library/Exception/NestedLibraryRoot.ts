import { DomainException } from '../../Shared/Exception/DomainException';

export class NestedLibraryRoot extends DomainException {
    constructor(other: string) {
        super('library.nested_root', { other });
    }
}
