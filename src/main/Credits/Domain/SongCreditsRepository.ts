import type { Id } from '../../Shared/Domain/Id';
import type { SongCredits } from './SongCredits';

export interface SongCreditsRepository {
    of(songId: Id<'Song'>): SongCredits;
    save(credits: SongCredits): void;
    all(): SongCredits[];
}
