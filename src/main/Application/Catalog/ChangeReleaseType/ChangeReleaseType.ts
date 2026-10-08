import type { ReleaseType } from '../../../Domain/Catalog/ReleaseType';
import type { Id } from '../../../Domain/Shared/Id';

export interface ChangeReleaseType {
    readonly id: Id<'Release'>;
    readonly type: ReleaseType;
}
