import { DomainException } from '../../Shared/Exception/DomainException';

export class KindNotAllowedHere extends DomainException {
    constructor(kind: string, target: string) {
        super('file.kind_not_allowed', { kind, target });
    }
}
