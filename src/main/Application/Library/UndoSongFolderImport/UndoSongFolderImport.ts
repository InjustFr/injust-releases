import type { Id } from '../../../Domain/Shared/Id';

export interface UndoSongFolderImport {
    readonly songIds: readonly Id<'Song'>[];
    readonly linkIds: readonly Id<'FileLink'>[];
}
