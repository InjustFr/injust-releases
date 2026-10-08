import { DomainException } from '../../Shared/Exception/DomainException';

export class CannotOpenFile extends DomainException {
    constructor(name: string) {
        super('file.cannot_open', { name });
    }
}
