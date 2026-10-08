import type { Id } from '../../Domain/Shared/Id';

export interface MissingLinks {
    among(linkIds: readonly Id<'FileLink'>[]): Promise<ReadonlySet<Id<'FileLink'>>>;
}
