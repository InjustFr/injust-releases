import type { PostKey } from '../../../Domain/Publishing/PostKey';
import type { Id } from '../../../Domain/Shared/Id';

export interface SetPostClips {
    readonly postKey: PostKey;
    readonly linkIds: readonly Id<'FileLink'>[];
}
