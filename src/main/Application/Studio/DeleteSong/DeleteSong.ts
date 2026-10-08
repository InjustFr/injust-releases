import type { Id } from '../../../Domain/Shared/Id';

export interface DeleteSong {
    readonly id: Id<'Song'>;
}
