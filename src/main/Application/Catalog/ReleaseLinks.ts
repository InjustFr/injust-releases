import type { CoverCandidate } from '../../Domain/Catalog/CoverCandidate';
import type { Id } from '../../Domain/Shared/Id';

export interface ReleaseLinks {
    get(linkId: Id<'FileLink'>): CoverCandidate;
}
