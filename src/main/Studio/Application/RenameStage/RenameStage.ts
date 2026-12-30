import type { Id } from '../../../Shared/Domain/Id';

export interface RenameStage {
    readonly stageId: Id<'Stage'>;
    readonly title: string | null;
}
