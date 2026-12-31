import type { Id } from '../../../Shared/Domain/Id';

export interface UndoSongFolderImport {
    readonly songIds: readonly Id<'Song'>[];
    readonly linkIds: readonly Id<'FileLink'>[];
}
