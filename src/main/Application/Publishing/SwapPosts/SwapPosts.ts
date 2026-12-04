import type { PostKey } from '../../../Domain/Publishing/PostKey';

export interface SwapPosts {
    readonly first: PostKey;
    readonly second: PostKey;
}
