import type { Id } from '../../../Shared/Domain/Id';

export interface RemoveTrack {
    readonly releaseId: Id<'Release'>;
    readonly songId: Id<'Song'>;
}
