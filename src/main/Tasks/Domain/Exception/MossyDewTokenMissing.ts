import { InvalidTaskSharing } from './InvalidTaskSharing';

export class MossyDewTokenMissing extends InvalidTaskSharing {
    constructor() {
        super('tasks.mossydew_token_missing');
    }
}
