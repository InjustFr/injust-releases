import { DomainException } from '../../Shared/Exception/DomainException';

export class UnknownMusicalKey extends DomainException {
    constructor(key: string) {
        super('song.unknown_key', { key });
    }
}
