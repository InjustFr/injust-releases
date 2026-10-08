import type { Id } from '../../../Domain/Shared/Id';

export interface ReorderTracks {
    readonly releaseId: Id<'Release'>;
    readonly songIds: readonly Id<'Song'>[];
}
