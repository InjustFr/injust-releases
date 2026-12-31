import { InvalidSongCredits } from './InvalidSongCredits';

export class SharesNotHundred extends InvalidSongCredits {
    constructor(total: number) {
        super('credits.shares_not_100', { total });
    }
}
