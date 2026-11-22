import type { PlannedPost } from '../../Domain/Publishing/PlannedPost';
import { Post } from '../../Domain/Publishing/Post';
import type { PostKey } from '../../Domain/Publishing/PostKey';
import type { PostRepository } from '../../Domain/Publishing/PostRepository';
import type { PublishingPlan } from '../../Domain/Publishing/PublishingPlan';
import type { Day } from '../../Domain/Shared/Day';
import { NotFound, NotFoundSubject } from '../../Domain/Shared/Exception/NotFound';
import type { Id } from '../../Domain/Shared/Id';
import type { Instant } from '../../Domain/Shared/Instant';

export interface ResolvedPost {
    readonly key: PostKey;
    readonly record: Post | null;
    readonly planned: PlannedPost | null;
    readonly slotDay: Day | null;
}

export const PostRecords = {
    resolve(key: PostKey, plan: PublishingPlan, posts: PostRepository): ResolvedPost {
        const planned = plan.post(key);
        const record = key.isSlot() || key.isStep() ? posts.bySlot(key) : posts.get(key.toString() as Id<'Post'>);
        if (record === null && planned === null) {
            throw new NotFound(NotFoundSubject.Post, key.toString());
        }
        const slotDay = key.isStep() ? (planned?.day ?? null) : key.isSlot() ? plan.slotDay(key) : null;
        return { key, record, planned, slotDay };
    },

    recordOf(resolved: ResolvedPost, newId: () => Id<'Post'>, now: Instant): { post: Post; isNew: boolean } {
        if (resolved.record !== null) {
            const post = resolved.record.isOpen() ? resolved.record.onSlotDay(resolved.slotDay) : resolved.record;
            return { post, isNew: false };
        }
        if (resolved.planned === null) {
            throw new NotFound(NotFoundSubject.Post, resolved.key.toString());
        }
        return { post: Post.fromSlot(newId(), resolved.key, resolved.planned, now), isNew: true };
    },

    settled(post: Post, slotDay: Day | null): Post {
        return post.isOpen() ? post.onSlotDay(slotDay) : post;
    },

    store(posts: PostRepository, post: Post, isNew: boolean): void {
        if (isNew) {
            posts.add(post);
        } else {
            posts.save(post);
        }
    },
};
