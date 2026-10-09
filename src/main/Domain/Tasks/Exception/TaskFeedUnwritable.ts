import { InvalidTaskSharing } from './InvalidTaskSharing';

export class TaskFeedUnwritable extends InvalidTaskSharing {
    constructor() {
        super('tasks.feed_unwritable');
    }
}
