import { InvalidTaskSharing } from './InvalidTaskSharing';

export class MossyDewRefusedToken extends InvalidTaskSharing {
    constructor() {
        super('tasks.mossydew_token_refused');
    }
}
