import type { PostKind } from '../../../Domain/Publishing/PostKind';
import type { Id } from '../../../Domain/Shared/Id';

export interface TagClip {
    readonly linkId: Id<'FileLink'>;
    readonly songId: Id<'Song'> | null;
    readonly kind: PostKind | null;
}
