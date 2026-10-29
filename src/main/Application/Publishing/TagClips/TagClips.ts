import type { PostKind } from '../../../Domain/Publishing/PostKind';
import type { Id } from '../../../Domain/Shared/Id';

export interface ClipTags {
    readonly linkId: Id<'FileLink'>;
    readonly songId: Id<'Song'> | null;
    readonly kind: PostKind | null;
}

export interface TagClips {
    readonly clips: readonly ClipTags[];
}
