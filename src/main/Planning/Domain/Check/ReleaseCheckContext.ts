import type { Plan } from '../Plan';
import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';
import type { Song } from '../../../Studio/Domain/Song';
import type { Release } from '../../../Catalog/Domain/Release';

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
