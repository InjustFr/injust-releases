import type { Id } from '../../../Domain/Shared/Id';
import type { SongMetadataInput } from '../../../Domain/Studio/SongMetadata';

export interface EditSongMetadata extends SongMetadataInput {
    readonly songId: Id<'Song'>;
}
