import { DomainException } from '../../Shared/Exception/DomainException';

export class SingleNeedsItsSong extends DomainException {
    constructor(single: string, parent: string) {
        super('track.single_needs_its_song', { single, parent });
    }
}
