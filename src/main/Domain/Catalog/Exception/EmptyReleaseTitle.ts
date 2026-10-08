import { DomainException } from '../../Shared/Exception/DomainException';

export class EmptyReleaseTitle extends DomainException {
    constructor() {
        super('release.empty_title');
    }
}
