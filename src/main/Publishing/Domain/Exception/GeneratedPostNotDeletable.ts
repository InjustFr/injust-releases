import { InvalidPost } from './InvalidPost';

export class GeneratedPostNotDeletable extends InvalidPost {
    constructor() {
        super('post.generated_not_deletable');
    }
}
