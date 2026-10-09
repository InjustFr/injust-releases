import type { PostKey } from '../../../Domain/Publishing/PostKey';
import type { WorkStatus } from '../../../Domain/Shared/WorkStatus';

export interface SetPostStatus {
    readonly key: PostKey;
    readonly status: WorkStatus;
}
