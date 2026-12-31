import type { Id } from '../../../Shared/Domain/Id';

export interface ReorderStages {
    readonly songId: Id<'Song'>;
    readonly stageIds: readonly Id<'Stage'>[];
}
