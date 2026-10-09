import type { PostKey } from '../../../Domain/Publishing/PostKey';
import type { Day } from '../../../Domain/Shared/Day';

export interface MovePost {
    readonly key: PostKey;
    readonly day: Day;
}
