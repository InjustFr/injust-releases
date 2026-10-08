import { DomainException } from '../../Shared/Exception/DomainException';

export class SingleParentMustBeEpOrAlbum extends DomainException {
    constructor(parent: string) {
        super('release.parent_not_ep_or_album', { parent });
    }
}
