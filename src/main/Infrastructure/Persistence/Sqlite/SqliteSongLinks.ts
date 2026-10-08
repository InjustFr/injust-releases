import type { SongLinks } from '../../../Application/Studio/SongLinks';
import { isFileKind, type FileKind } from '../../../Domain/Library/FileKind';
import { LinkTargetType, type LinkTarget } from '../../../Domain/Library/LinkTarget';
import { NotFound, NotFoundSubject } from '../../../Domain/Shared/Exception/NotFound';
import type { Id } from '../../../Domain/Shared/Id';
import type { MasterCandidate } from '../../../Domain/Studio/MasterCandidate';
import type { LinkTargetRow } from './Rows';
import type { SqliteDatabase } from './SqliteDatabase';

function targetOf(row: LinkTargetRow): LinkTarget {
    if (row.song_id !== null) {
        return { type: LinkTargetType.Song, id: row.song_id };
    }
    if (row.stage_id !== null) {
        return { type: LinkTargetType.Stage, id: row.stage_id };
    }
    if (row.release_id !== null) {
        return { type: LinkTargetType.Release, id: row.release_id };
    }
    if (row.plan_step_id !== null) {
        return { type: LinkTargetType.PlanStep, id: row.plan_step_id };
    }
    throw new Error(`File link ${row.id} has no target.`);
}

function kindOf(row: LinkTargetRow): FileKind {
    if (!isFileKind(row.kind)) {
        throw new Error(`Unknown file kind in the database: ${row.kind}`);
    }
    return row.kind;
}

export class SqliteSongLinks implements SongLinks {
    constructor(private readonly database: SqliteDatabase) {}

    get(linkId: Id<'FileLink'>): MasterCandidate {
        const row = this.database.get<LinkTargetRow>(
            'SELECT id, kind, song_id, stage_id, release_id, plan_step_id FROM file_links WHERE id = :id',
            { id: linkId },
        );
        if (row === undefined) {
            throw new NotFound(NotFoundSubject.File, linkId);
        }
        const kind = kindOf(row);
        const target = targetOf(row);
        return { id: () => linkId, kind: () => kind, target: () => target };
    }

    moveToSong(stageId: Id<'Stage'>, songId: Id<'Song'>): void {
        this.database.run('UPDATE OR IGNORE file_links SET song_id = :song, stage_id = NULL WHERE stage_id = :stage', {
            song: songId,
            stage: stageId,
        });
    }
}
