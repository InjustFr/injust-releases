import type { ReleaseTone } from '../../../Catalog/Domain/ReleaseTone';
import type { ReleaseType } from '../../../Catalog/Domain/ReleaseType';
import type { Day } from '../../../Shared/Domain/Day';

export interface CreateRelease {
    readonly title: string;
    readonly type: ReleaseType;
    readonly releaseOn: Day | null;
    readonly tone: ReleaseTone | null;
}
