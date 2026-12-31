import { InvalidSongCredits } from './InvalidSongCredits';

export class TooManyCredits extends InvalidSongCredits {
    constructor() {
        super('credits.too_many');
    }
}
