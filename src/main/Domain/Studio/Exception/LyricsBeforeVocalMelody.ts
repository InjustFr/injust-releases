import { DomainException } from '../../Shared/Exception/DomainException';

export class LyricsBeforeVocalMelody extends DomainException {
    constructor() {
        super('stage.lyrics_before_melody');
    }
}
