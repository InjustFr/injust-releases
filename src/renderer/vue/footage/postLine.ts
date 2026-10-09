import type { ClipRefView, PostKind, PostView } from '../../../contract/views';

export type ClipLine =
    | { type: 'clips'; clips: ClipRefView[] }
    | { type: 'pick'; n: number; kind: PostKind; song: string }
    | { type: 'none_left'; kind: PostKind; song: string }
    | { type: 'which' };

export function clipLine(post: Pick<PostView, 'clips' | 'clipNote' | 'stockLeft' | 'kind' | 'song'>): ClipLine | null {
    if (post.clips.length > 0) {
        return { type: 'clips', clips: post.clips };
    }
    const song = post.song?.title ?? null;
    switch (post.clipNote) {
        case 'pick':
            return song === null || post.stockLeft === null ? null : { type: 'pick', n: post.stockLeft, kind: post.kind, song };
        case 'none_left':
            return song === null ? null : { type: 'none_left', kind: post.kind, song };
        case 'which':
            return { type: 'which' };
        case null:
            return null;
    }
}

export const canPick = (line: ClipLine | null): boolean => line?.type === 'pick' || line?.type === 'which';
