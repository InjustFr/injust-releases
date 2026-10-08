import type { Id } from '../../../Domain/Shared/Id';

export interface CompleteSongStages {
    readonly songId: Id<'Song'>;
}
