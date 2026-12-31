import type { Id } from '../../../Shared/Domain/Id';

export interface AttachSingle {
    readonly id: Id<'Release'>;
    readonly parentId: Id<'Release'>;
}
