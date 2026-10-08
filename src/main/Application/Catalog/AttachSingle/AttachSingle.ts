import type { Id } from '../../../Domain/Shared/Id';

export interface AttachSingle {
    readonly id: Id<'Release'>;
    readonly parentId: Id<'Release'>;
}
