import type { PostKey } from '../../../Domain/Publishing/PostKey';

export interface ResetPost {
    readonly key: PostKey;
}
