import { PostKey } from '../../Domain/Publishing/PostKey';
import type { PostRepository } from '../../Domain/Publishing/PostRepository';
import type { Instant } from '../../Domain/Shared/Instant';
import type { StatRow } from '../../Domain/Stats/StatRow';

export const keepMatchedPosts = (rows: readonly StatRow[], posts: PostRepository, now: Instant): void => {
    for (const raw of new Set(rows.map((row) => row.toState().postKey))) {
        const key = raw === null ? null : PostKey.parse(raw);
        const post = key?.isSlot() === true ? posts.bySlot(key) : null;
        if (post !== null) {
            posts.save(post.kept(now));
        }
    }
};
