import type { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';

export interface MarkClipUsed {
    readonly linkId: Id<'FileLink'>;
    readonly on: Day | null;
}
