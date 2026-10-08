import { DomainException } from '../../Shared/Exception/DomainException';

export class CoverNotLinkedToRelease extends DomainException {
    constructor() {
        super('release.cover_not_linked');
    }
}
