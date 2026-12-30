import type { Id } from '../../../Shared/Domain/Id';

export interface UnpickClip {
    readonly linkId: Id<'FileLink'>;
}
