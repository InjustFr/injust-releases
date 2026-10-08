import type { Id } from '../../../Domain/Shared/Id';

export interface ChooseCover {
    readonly releaseId: Id<'Release'>;
    readonly linkId: Id<'FileLink'> | null;
}
