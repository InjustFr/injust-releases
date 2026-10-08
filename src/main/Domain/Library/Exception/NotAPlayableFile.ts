import { DomainException } from '../../Shared/Exception/DomainException';

export class NotAPlayableFile extends DomainException {
    constructor(name: string) {
        super('file.not_playable', { name });
    }
}
