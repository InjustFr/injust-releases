import type { Id } from '../../../Shared/Domain/Id';

export interface ReorderTracks {
    readonly releaseId: Id<'Release'>;
    readonly songIds: readonly Id<'Song'>[];
}
