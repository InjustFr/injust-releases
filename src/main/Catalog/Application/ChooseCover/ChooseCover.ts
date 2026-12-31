import type { Id } from '../../../Shared/Domain/Id';

export interface ChooseCover {
    readonly releaseId: Id<'Release'>;
    readonly linkId: Id<'FileLink'> | null;
}
