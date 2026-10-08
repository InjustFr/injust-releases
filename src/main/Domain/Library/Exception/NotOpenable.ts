import { DomainException } from '../../Shared/Exception/DomainException';

export class NotOpenable extends DomainException {
    constructor(name: string) {
        super('file.not_openable', { name });
    }
}
