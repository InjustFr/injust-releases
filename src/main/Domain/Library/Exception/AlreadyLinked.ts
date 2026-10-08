import { DomainException } from '../../Shared/Exception/DomainException';

export class AlreadyLinked extends DomainException {
    constructor(name: string) {
        super('file.already_linked', { name });
    }
}
