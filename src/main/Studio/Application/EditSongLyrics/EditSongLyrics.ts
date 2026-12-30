import type { Id } from '../../../Shared/Domain/Id';

export interface EditSongLyrics {
    readonly songId: Id<'Song'>;
    readonly lyrics: string | null;
}
