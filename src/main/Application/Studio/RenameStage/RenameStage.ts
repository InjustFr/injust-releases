import type { Id } from '../../../Domain/Shared/Id';

export interface RenameStage {
    readonly stageId: Id<'Stage'>;
    readonly title: string | null;
}
