import type { Id } from '../../../Shared/Domain/Id';

export interface DeleteRelease {
    readonly id: Id<'Release'>;
}
