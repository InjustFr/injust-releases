import { InvalidStatMatch } from './InvalidStatMatch';

export class StatRowNotMatchable extends InvalidStatMatch {
    constructor() {
        super('stats.row_not_video');
    }
}
