import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';

export interface RescheduleRelease {
    readonly id: Id<'Release'>;
    readonly releaseOn: Day | null;
    readonly shiftSingles: boolean;
}
