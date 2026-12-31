import type { ReleaseType } from '../../../Catalog/Domain/ReleaseType';
import type { Id } from '../../../Shared/Domain/Id';

export interface ChangeReleaseType {
    readonly id: Id<'Release'>;
    readonly type: ReleaseType;
}
