import type { SongLinks } from '../../../Application/Studio/SongLinks';
import { NotFound, NotFoundSubject } from '../../../Domain/Shared/Exception/NotFound';
import type { Id } from '../../../Domain/Shared/Id';
import type { MasterCandidate } from '../../../Domain/Studio/MasterCandidate';
import { SqliteLinkPaths } from './SqliteLinkPaths';
import type { SqliteDatabase } from './SqliteDatabase';

export class SqliteSongLinks implements SongLinks {
    private readonly paths: SqliteLinkPaths;

    constructor(private readonly database: SqliteDatabase) {
        this.paths = new SqliteLinkPaths(database);
    }

    get(linkId: Id<'FileLink'>): MasterCandidate {
        const facts = this.paths.get(linkId);
        if (facts === null) {
            throw new NotFound(NotFoundSubject.File, linkId);
        }
        return { id: () => facts.id, kind: () => facts.kind, target: () => facts.target };
    }

    moveToSong(stageId: Id<'Stage'>, songId: Id<'Song'>): void {
        this.database.run('UPDATE OR IGNORE file_links SET song_id = :song, stage_id = NULL WHERE stage_id = :stage', {
            song: songId,
            stage: stageId,
        });
    }
}
