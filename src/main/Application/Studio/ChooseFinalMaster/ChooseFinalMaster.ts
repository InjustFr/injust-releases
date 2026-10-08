import type { Id } from '../../../Domain/Shared/Id';

export interface ChooseFinalMaster {
    readonly songId: Id<'Song'>;
    readonly linkId: Id<'FileLink'> | null;
}
