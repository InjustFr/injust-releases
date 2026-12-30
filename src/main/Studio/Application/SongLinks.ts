import type { Id } from '../../Shared/Domain/Id';
import type { MasterCandidate } from '../Domain/MasterCandidate';

export interface SongLinks {
    get(linkId: Id<'FileLink'>): MasterCandidate;
}
