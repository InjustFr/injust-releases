import { InvalidPost } from './InvalidPost';

export class PostDayOutOfRange extends InvalidPost {
    constructor() {
        super('post.day_out_of_range');
    }
}
