import type { PostKey } from '../../Domain/PostKey';
import type { WorkStatus } from '../../../Shared/Domain/WorkStatus';

export interface SetPostStatus {
    readonly key: PostKey;
    readonly status: WorkStatus;
}
