import type { PostView, StatSource, StatsView } from '../../../../contract/views';
import { STAT_SOURCES } from './figures';

export interface PostedNotTicked {
    post: PostView;
    sources: StatSource[];
}

export function postedNotTicked(entries: StatsView['postedNotTicked']): PostedNotTicked[] {
    const grouped = new Map<string, PostedNotTicked>();
    for (const entry of entries) {
        const known = grouped.get(entry.post.key);
        if (known === undefined) {
            grouped.set(entry.post.key, { post: entry.post, sources: [entry.source] });
        } else if (!known.sources.includes(entry.source)) {
            known.sources.push(entry.source);
        }
    }
    return [...grouped.values()].map((entry) => ({
        post: entry.post,
        sources: [...entry.sources].sort((a, b) => STAT_SOURCES.indexOf(a) - STAT_SOURCES.indexOf(b)),
    }));
}
