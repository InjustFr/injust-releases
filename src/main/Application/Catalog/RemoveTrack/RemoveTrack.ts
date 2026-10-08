import type { Id } from '../../../Domain/Shared/Id';

export interface RemoveTrack {
    readonly releaseId: Id<'Release'>;
    readonly songId: Id<'Song'>;
}
