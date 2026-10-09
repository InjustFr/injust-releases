import type { Id } from '../Shared/Id';
import type { SongCredits } from './SongCredits';

export interface SongCreditsRepository {
    of(songId: Id<'Song'>): SongCredits;
    save(credits: SongCredits): void;
    all(): SongCredits[];
}
