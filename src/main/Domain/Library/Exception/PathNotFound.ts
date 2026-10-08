import { DomainException } from '../../Shared/Exception/DomainException';

export class PathNotFound extends DomainException {
    constructor(name: string) {
        super('file.not_found_on_disk', { name });
    }
}
