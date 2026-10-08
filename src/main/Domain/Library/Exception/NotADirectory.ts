import { DomainException } from '../../Shared/Exception/DomainException';

export class NotADirectory extends DomainException {
    constructor(name: string) {
        super('library.not_a_directory', { name });
    }
}
