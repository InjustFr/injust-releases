import type { Id } from '../../Domain/Shared/Id';
import type { Instant } from '../../Domain/Shared/Instant';

export interface SongTracklists {
    removeEverywhere(songId: Id<'Song'>, now: Instant): void;
}
