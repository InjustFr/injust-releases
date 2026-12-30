import type { Id } from '../../../Shared/Domain/Id';
import type { WorkStatus } from '../../../Shared/Domain/WorkStatus';

export interface SetStageStatus {
    readonly stageId: Id<'Stage'>;
    readonly status: WorkStatus;
}
