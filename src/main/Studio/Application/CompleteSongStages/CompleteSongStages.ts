import type { Id } from '../../../Shared/Domain/Id';

export interface CompleteSongStages {
    readonly songId: Id<'Song'>;
}
