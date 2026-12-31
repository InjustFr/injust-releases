import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';

export interface ClipUse {
    readonly linkId: Id<'FileLink'>;
    readonly on: Day | null;
}

export interface MarkClipsUsed {
    readonly clips: readonly ClipUse[];
}
