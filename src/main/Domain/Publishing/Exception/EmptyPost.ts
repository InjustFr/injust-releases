import { InvalidPost } from './InvalidPost';

export class EmptyPost extends InvalidPost {
    constructor() {
        super('post.empty');
    }
}
