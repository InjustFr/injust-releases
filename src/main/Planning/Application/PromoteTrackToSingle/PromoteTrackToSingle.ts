import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';

export interface PromoteTrackToSingle {
    readonly releaseId: Id<'Release'>;
    readonly songId: Id<'Song'>;
    readonly releaseOn: Day | null;
}
