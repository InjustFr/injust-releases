import type { Plan } from '../../Planning/Plan';
import type { Day } from '../../Shared/Day';
import type { Id } from '../../Shared/Id';
import type { Song } from '../../Studio/Song';
import type { Release } from '../Release';

export interface ReleaseCheckContext {
    readonly release: Release;
    readonly songs: readonly Song[];
    readonly parent: Release | null;
    readonly singles: readonly Release[];
    readonly plan: Plan;
    readonly others: readonly Release[];
    readonly today: Day;
    readonly missingLinks: ReadonlySet<Id<'FileLink'>>;
}
