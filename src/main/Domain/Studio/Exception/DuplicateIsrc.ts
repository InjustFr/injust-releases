import { DomainException } from '../../Shared/Exception/DomainException';

export class DuplicateIsrc extends DomainException {
    constructor(isrc: string, song: string) {
        super('song.duplicate_isrc', { isrc, song });
    }
}
