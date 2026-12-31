import type { PostKey } from '../../Domain/PostKey';
import type { Id } from '../../../Shared/Domain/Id';

export interface PickClip {
    readonly linkId: Id<'FileLink'>;
    readonly postKey: PostKey;
}
