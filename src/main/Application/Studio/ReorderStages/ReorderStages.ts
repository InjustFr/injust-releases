import type { Id } from '../../../Domain/Shared/Id';

export interface ReorderStages {
    readonly songId: Id<'Song'>;
    readonly stageIds: readonly Id<'Stage'>[];
}
