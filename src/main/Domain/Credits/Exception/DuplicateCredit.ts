import { InvalidSongCredits } from './InvalidSongCredits';

export class DuplicateCredit extends InvalidSongCredits {
    constructor(name: string) {
        super('credits.duplicate', { name });
    }
}
