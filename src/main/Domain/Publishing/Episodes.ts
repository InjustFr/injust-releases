import { WorkStatus } from '../Shared/WorkStatus';
import type { PlannedPost } from './PlannedPost';

export const Episodes = {
    numbered(posts: readonly PlannedPost[]): PlannedPost[] {
        const counts = new Map<string, number>();
        return posts.map((post) => {
            if (post.seriesId === null || post.status === WorkStatus.Skipped) {
                return post;
            }
            const episode = (counts.get(post.seriesId) ?? 0) + 1;
            counts.set(post.seriesId, episode);
            return { ...post, episode };
        });
    },
};
