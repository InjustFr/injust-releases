import type { SongCreditInput, SongWriter } from '../../../Domain/Credits/SongCredits';
import type { Id } from '../../../Domain/Shared/Id';

export interface SetSongCredits {
    readonly songId: Id<'Song'>;
    readonly writers: readonly SongWriter[];
    readonly credits: readonly SongCreditInput[];
}
