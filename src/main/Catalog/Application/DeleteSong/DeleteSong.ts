import type { Id } from '../../../Shared/Domain/Id';

export interface DeleteSong {
    readonly id: Id<'Song'>;
}
