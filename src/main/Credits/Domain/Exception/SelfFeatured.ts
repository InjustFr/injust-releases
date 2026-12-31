import { InvalidSongCredits } from './InvalidSongCredits';

export class SelfFeatured extends InvalidSongCredits {
    constructor(name: string) {
        super('credits.self_featured', { name });
    }
}
