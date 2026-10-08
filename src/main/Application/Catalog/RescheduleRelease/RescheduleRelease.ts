import type { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';

export interface RescheduleRelease {
    readonly id: Id<'Release'>;
    readonly releaseOn: Day | null;
    readonly shiftSingles: boolean;
}
