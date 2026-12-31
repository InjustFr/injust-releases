import type { Id } from '../../../Shared/Domain/Id';

export interface RemoveStage {
    readonly stageId: Id<'Stage'>;
}
