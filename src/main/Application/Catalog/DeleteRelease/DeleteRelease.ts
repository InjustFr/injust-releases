import type { Id } from '../../../Domain/Shared/Id';

export interface DeleteRelease {
    readonly id: Id<'Release'>;
}
