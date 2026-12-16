import type { PlannedPost } from '../../Domain/Publishing/PlannedPost';
import { Post } from '../../Domain/Publishing/Post';
import type { PostKey } from '../../Domain/Publishing/PostKey';
import type { PostRepository } from '../../Domain/Publishing/PostRepository';
import type { PublishingPlan } from '../../Domain/Publishing/PublishingPlan';
import { NotFound, NotFoundSubject } from '../../Domain/Shared/Exception/NotFound';
import type { Id } from '../../Domain/Shared/Id';
import type { Instant } from '../../Domain/Shared/Instant';

export interface ResolvedPost {
    readonly key: PostKey;
    readonly record: Post | null;
    readonly planned: PlannedPost | null;
}

export const PostRows = {
    resolve(key: PostKey, plan: PublishingPlan, posts: PostRepository): ResolvedPost {
        const planned = plan.post(key);
        const record = key.isSlot() || key.isStep() ? posts.bySlot(key) : posts.get(key.toString() as Id<'Post'>);
        if (record === null && planned === null) {
            throw new NotFound(NotFoundSubject.Post, key.toString());
        }
        return { key, record, planned };
    },

    rowOf(resolved: ResolvedPost, newId: () => Id<'Post'>, now: Instant): { post: Post; isNew: boolean } {
        if (resolved.record !== null) {
            return { post: resolved.record, isNew: false };
        }
        if (resolved.planned === null) {
            throw new NotFound(NotFoundSubject.Post, resolved.key.toString());
        }
        return { post: Post.fromSlot(newId(), resolved.key, resolved.planned, now), isNew: true };
    },

    store(posts: PostRepository, post: Post, isNew: boolean): void {
        if (isNew) {
            posts.add(post);
        } else {
            posts.save(post);
        }
    },
};
