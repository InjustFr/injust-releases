import type { CoverCandidate } from '../Domain/CoverCandidate';
import type { Id } from '../../Shared/Domain/Id';

export interface ReleaseLinks {
    get(linkId: Id<'FileLink'>): CoverCandidate;
}
