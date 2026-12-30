import type { PostKey } from '../../Domain/PostKey';

export interface SwapPosts {
    readonly first: PostKey;
    readonly second: PostKey;
}
