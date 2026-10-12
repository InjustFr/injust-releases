import { InvalidTaskSharing } from './InvalidTaskSharing';

export class InvalidMossyDewUrl extends InvalidTaskSharing {
    constructor() {
        super('tasks.invalid_mossydew_url');
    }
}
