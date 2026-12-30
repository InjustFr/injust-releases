import type { Id } from '../../../Shared/Domain/Id';
import type { SongMetadataInput } from '../../Domain/SongMetadata';

export interface EditSongMetadata extends SongMetadataInput {
    readonly songId: Id<'Song'>;
}
