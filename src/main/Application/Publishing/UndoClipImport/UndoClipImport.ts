import type { Id } from '../../../Domain/Shared/Id';

export interface UndoClipImport {
    readonly linkIds: readonly Id<'FileLink'>[];
}
