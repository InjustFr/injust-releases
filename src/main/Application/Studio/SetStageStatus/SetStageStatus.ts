import type { Id } from '../../../Domain/Shared/Id';
import type { WorkStatus } from '../../../Domain/Shared/WorkStatus';

export interface SetStageStatus {
    readonly stageId: Id<'Stage'>;
    readonly status: WorkStatus;
}
