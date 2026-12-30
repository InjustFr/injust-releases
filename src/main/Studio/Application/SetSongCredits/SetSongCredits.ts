import type { SongCreditInput, SongWriter } from '../../../Credits/Domain/SongCredits';
import type { Id } from '../../../Shared/Domain/Id';

export interface SetSongCredits {
    readonly songId: Id<'Song'>;
    readonly writers: readonly SongWriter[];
    readonly credits: readonly SongCreditInput[];
}
