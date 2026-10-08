import { DomainException } from '../../Shared/Exception/DomainException';

export class LyricsDoneBeforeVocalMelody extends DomainException {
    constructor() {
        super('stage.lyrics_done_before_melody');
    }
}
