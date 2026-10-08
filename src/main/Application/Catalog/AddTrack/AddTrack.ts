import type { Id } from '../../../Domain/Shared/Id';

export interface AddTrack {
    readonly releaseId: Id<'Release'>;
    readonly songId: Id<'Song'>;
    readonly position: number | null;
}
