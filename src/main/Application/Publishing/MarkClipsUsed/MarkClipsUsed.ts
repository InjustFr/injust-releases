import type { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';

export interface ClipUse {
    readonly linkId: Id<'FileLink'>;
    readonly on: Day | null;
}

export interface MarkClipsUsed {
    readonly clips: readonly ClipUse[];
}
