import type { Id } from '../Shared/Id';
import type { Instant } from '../Shared/Instant';

export interface Track {
    readonly songId: Id<'Song'>;
    readonly position: number;
    readonly addedAt: Instant;
}
