import { DomainException } from '../../Shared/Exception/DomainException';

export class InvalidDuration extends DomainException {
    constructor() {
        super('song.invalid_duration');
    }
}
