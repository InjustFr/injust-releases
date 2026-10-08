import type { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';

export interface PromoteTrackToSingle {
    readonly releaseId: Id<'Release'>;
    readonly songId: Id<'Song'>;
    readonly releaseOn: Day | null;
}
