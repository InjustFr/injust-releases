import type { Id } from '../../../Domain/Shared/Id';

export interface RemoveStage {
    readonly stageId: Id<'Stage'>;
}
