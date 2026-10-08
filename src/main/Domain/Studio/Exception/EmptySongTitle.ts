import { DomainException } from '../../Shared/Exception/DomainException';

export class EmptySongTitle extends DomainException {
    constructor() {
        super('song.empty_title');
    }
}
