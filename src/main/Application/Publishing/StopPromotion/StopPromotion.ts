import type { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';

export interface StopPromotion {
    readonly songId: Id<'Song'>;
    readonly on: Day;
}
