import { DomainException } from '../../Shared/Exception/DomainException';

export class InvalidBpm extends DomainException {
    constructor(bpm: number) {
        super('song.invalid_bpm', { bpm });
    }
}
