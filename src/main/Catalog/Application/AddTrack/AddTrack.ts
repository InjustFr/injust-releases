import type { Id } from '../../../Shared/Domain/Id';

export interface AddTrack {
    readonly releaseId: Id<'Release'>;
    readonly songId: Id<'Song'>;
    readonly position: number | null;
}
