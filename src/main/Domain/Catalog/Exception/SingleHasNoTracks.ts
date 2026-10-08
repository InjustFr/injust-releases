import { DomainException } from '../../Shared/Exception/DomainException';

export class SingleHasNoTracks extends DomainException {
    constructor(single: string) {
        super('release.single_has_no_tracks', { single });
    }
}
