import type { Id } from '../../../Shared/Domain/Id';

export interface ChooseFinalMaster {
    readonly songId: Id<'Song'>;
    readonly linkId: Id<'FileLink'> | null;
}
