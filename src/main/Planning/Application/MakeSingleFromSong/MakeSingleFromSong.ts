import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';

export interface MakeSingleFromSong {
    readonly songId: Id<'Song'>;
    readonly title: string;
    readonly releaseOn: Day | null;
}
