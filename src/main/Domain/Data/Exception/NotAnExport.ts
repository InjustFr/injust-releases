import { DomainException } from '../../Shared/Exception/DomainException';

export class NotAnExport extends DomainException {
    constructor(name: string) {
        super('data.not_an_export', { name });
    }
}
