import { InvalidSongCredits } from './InvalidSongCredits';

export class UnknownContributor extends InvalidSongCredits {
    constructor(id: string) {
        super('credits.unknown_contributor', { id });
    }
}
