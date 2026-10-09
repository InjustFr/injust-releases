import type { PostKey } from '../../../Domain/Publishing/PostKey';

export interface DeletePost {
    readonly key: PostKey;
}
