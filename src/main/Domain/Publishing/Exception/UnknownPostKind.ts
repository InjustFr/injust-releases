import { InvalidPost } from './InvalidPost';

export class UnknownPostKind extends InvalidPost {
    constructor(kind: string) {
        super('post.unknown_kind', { kind });
    }
}
