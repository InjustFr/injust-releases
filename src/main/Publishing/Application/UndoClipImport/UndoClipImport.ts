import type { Id } from '../../../Shared/Domain/Id';

export interface UndoClipImport {
    readonly linkIds: readonly Id<'FileLink'>[];
}
