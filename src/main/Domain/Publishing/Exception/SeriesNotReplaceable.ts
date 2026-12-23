import { InvalidPost } from './InvalidPost';

export class SeriesNotReplaceable extends InvalidPost {
    constructor() {
        super('post.series_not_replaceable');
    }
}
