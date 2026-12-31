import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';

export interface Track {
    readonly songId: Id<'Song'>;
    readonly position: number;
    readonly addedAt: Instant;
}
