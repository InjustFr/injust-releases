import type { Id } from '../../../Domain/Shared/Id';

export interface UnpickClip {
    readonly linkId: Id<'FileLink'>;
}
