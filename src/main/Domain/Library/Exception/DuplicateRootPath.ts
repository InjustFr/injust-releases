import { DomainException } from '../../Shared/Exception/DomainException';

export class DuplicateRootPath extends DomainException {
    constructor(path: string) {
        super('library.duplicate_path', { path });
    }
}
