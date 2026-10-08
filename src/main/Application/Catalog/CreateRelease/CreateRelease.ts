import type { ReleaseTone } from '../../../Domain/Catalog/ReleaseTone';
import type { ReleaseType } from '../../../Domain/Catalog/ReleaseType';
import type { Day } from '../../../Domain/Shared/Day';

export interface CreateRelease {
    readonly title: string;
    readonly type: ReleaseType;
    readonly releaseOn: Day | null;
    readonly tone: ReleaseTone | null;
}
