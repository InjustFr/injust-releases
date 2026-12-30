import { WorkStatus } from '../Shared/WorkStatus';
import type { PlannedPost } from './PlannedPost';

const groupOf = (post: PlannedPost): string => post.record?.episodeGroup() ?? post.key.toString();

export const Episodes = {
    groupOf,

    numbered(posts: readonly PlannedPost[]): PlannedPost[] {
        const sizes = new Map<string, number>();
        for (const post of posts) {
            sizes.set(groupOf(post), (sizes.get(groupOf(post)) ?? 0) + 1);
        }
        const startOf = (post: PlannedPost): number =>
            (((sizes.get(groupOf(post)) ?? 0) > 1 ? post.record?.episodeFrom() : null) ?? post.day).epochDays();
        const numbers = new Map<string, number>();
        const counts = new Map<string, number>();
        const counted = posts.filter((post) => post.seriesId !== null && post.status !== WorkStatus.Skipped);
        for (const post of [...counted].sort((a, b) => startOf(a) - startOf(b))) {
            const { seriesId } = post;
            if (seriesId !== null && !numbers.has(groupOf(post))) {
                const episode = (counts.get(seriesId) ?? 0) + 1;
                counts.set(seriesId, episode);
                numbers.set(groupOf(post), episode);
            }
        }
        return posts.map((post) =>
            post.seriesId === null || post.status === WorkStatus.Skipped ? post : { ...post, episode: numbers.get(groupOf(post)) ?? null },
        );
    },
};
