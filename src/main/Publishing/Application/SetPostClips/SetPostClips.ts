import type { PostKey } from '../../Domain/PostKey';
import type { Id } from '../../../Shared/Domain/Id';

export interface SetPostClips {
    readonly postKey: PostKey;
    readonly linkIds: readonly Id<'FileLink'>[];
}
