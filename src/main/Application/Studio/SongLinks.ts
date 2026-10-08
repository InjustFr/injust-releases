import type { Id } from '../../Domain/Shared/Id';
import type { MasterCandidate } from '../../Domain/Studio/MasterCandidate';

export interface SongLinks {
    get(linkId: Id<'FileLink'>): MasterCandidate;
    moveToSong(stageId: Id<'Stage'>, songId: Id<'Song'>): void;
}
