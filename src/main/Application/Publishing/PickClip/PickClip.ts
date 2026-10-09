import type { PostKey } from '../../../Domain/Publishing/PostKey';
import type { Id } from '../../../Domain/Shared/Id';

export interface PickClip {
    readonly linkId: Id<'FileLink'>;
    readonly postKey: PostKey;
}
