import { InvalidSongCredits } from './InvalidSongCredits';

export class InstrumentMismatch extends InvalidSongCredits {
    constructor(name: string) {
        super('credits.instrument_mismatch', { name });
    }
}
