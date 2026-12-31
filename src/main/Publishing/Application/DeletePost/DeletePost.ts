import type { PostKey } from '../../Domain/PostKey';

export interface DeletePost {
    readonly key: PostKey;
}
