import type { Id } from '../../../Shared/Domain/Id';
import type { SongTake } from '../../Domain/SongTake';

export interface ChooseSongTake {
    readonly songId: Id<'Song'>;
    readonly take: SongTake | null;
}
