import type { Id } from '../../../Domain/Shared/Id';

export interface EditSongLyrics {
    readonly songId: Id<'Song'>;
    readonly lyrics: string | null;
}
