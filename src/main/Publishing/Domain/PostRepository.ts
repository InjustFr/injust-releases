import type { Id } from '../../Shared/Domain/Id';
import type { Post } from './Post';
import type { PostKey } from './PostKey';

export interface PostRepository {
    get(id: Id<'Post'>): Post;
    bySlot(key: PostKey): Post | null;
    add(post: Post): void;
    save(post: Post): void;
    remove(id: Id<'Post'>): void;
    all(): Post[];
    matchedKeys(): ReadonlySet<string>;
}
