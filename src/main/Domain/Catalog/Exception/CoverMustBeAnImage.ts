import { DomainException } from '../../Shared/Exception/DomainException';

export class CoverMustBeAnImage extends DomainException {
    constructor() {
        super('release.cover_not_image');
    }
}
