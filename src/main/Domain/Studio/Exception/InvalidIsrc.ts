import { DomainException } from '../../Shared/Exception/DomainException';

export class InvalidIsrc extends DomainException {
    constructor(isrc: string) {
        super('song.invalid_isrc', { isrc });
    }
}
