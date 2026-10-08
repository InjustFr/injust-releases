import { DomainException } from '../../Shared/Exception/DomainException';

export class ReleaseNotOut extends DomainException {
    constructor(title: string) {
        super('release.not_out', { title });
    }
}
