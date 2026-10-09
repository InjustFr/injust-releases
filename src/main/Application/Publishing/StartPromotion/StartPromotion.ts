import type { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';

export interface StartPromotion {
    readonly songId: Id<'Song'>;
    readonly on: Day;
}
