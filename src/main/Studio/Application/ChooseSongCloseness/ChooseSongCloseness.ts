import type { Id } from '../../../Shared/Domain/Id';
import type { SongCloseness } from '../../Domain/SongCloseness';

export interface ChooseSongCloseness {
    readonly songId: Id<'Song'>;
    readonly closeness: SongCloseness | null;
}
