import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';

export interface StopPromotion {
    readonly songId: Id<'Song'>;
    readonly on: Day;
}
