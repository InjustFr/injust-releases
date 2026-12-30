import type { PostKind } from '../../Domain/PostKind';
import type { Id } from '../../../Shared/Domain/Id';

export interface ClipTags {
    readonly linkId: Id<'FileLink'>;
    readonly songId: Id<'Song'> | null;
    readonly kind: PostKind | null;
}

export interface TagClips {
    readonly clips: readonly ClipTags[];
}
