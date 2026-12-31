import { InvalidTaskSharing } from './InvalidTaskSharing';

export class ClosedLaterInInjust extends InvalidTaskSharing {
    constructor() {
        super('tasks.closed_later_in_injust');
    }
}
