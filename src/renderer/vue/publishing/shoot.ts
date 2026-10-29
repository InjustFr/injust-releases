import type { PostView, PublishingView } from '../../../contract/views';

export interface ShootCounts {
    n: number;
    posted: number;
    toCut: number;
}

export const initialShoot = (videos: readonly PostView[], size: number): Set<string> =>
    new Set(videos.slice(0, size).map((video) => video.key));

export function shootCounts(videos: readonly PostView[], ticked: ReadonlySet<string>): ShootCounts {
    const chosen = videos.filter((video) => ticked.has(video.key));
    const posted = chosen.filter((video) => video.status === 'done').length;
    return { n: chosen.length, posted, toCut: chosen.length - posted };
}

export const toCut = (view: Pick<PublishingView, 'missed' | 'posts'>): PostView[] =>
    [...view.missed, ...view.posts].filter(
        (post) => post.progress === 'shot' && post.step === null && (post.status === 'todo' || post.status === 'in_progress'),
    );
