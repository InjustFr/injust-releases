import { FileLink } from '../../../Domain/FileLink';
import type { FileLinkRepository } from '../../../Domain/FileLinkRepository';
import { LinkLocation } from '../../../Domain/LinkLocation';
import { LinkTargetType, type LinkTarget } from '../../../Domain/LinkTarget';
import { NotFound, NotFoundSubject } from '../../../../Shared/Domain/Exception/NotFound';
import type { Id } from '../../../../Shared/Domain/Id';
import { Instant } from '../../../../Shared/Domain/Instant';
import { FileLinkRows } from './FileLinkRows';
import type { FileLinkRow } from '../../../../Shared/Infrastructure/Persistence/Sqlite/Rows';
import type { SqliteDatabase, SqlParams } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

const SELECT = `SELECT id, root_id, relative_path, absolute_path, is_directory, kind, label, version, song_id, stage_id, release_id, plan_step_id,
    shoot_id, added_at FROM file_links`;
const ORDER = 'ORDER BY added_at, id';

const TARGET_COLUMN: Readonly<Record<LinkTargetType, string>> = {
    [LinkTargetType.Song]: 'song_id',
    [LinkTargetType.Stage]: 'stage_id',
    [LinkTargetType.Release]: 'release_id',
    [LinkTargetType.PlanStep]: 'plan_step_id',
    [LinkTargetType.Shoot]: 'shoot_id',
};

function locationOf(row: FileLinkRow): LinkLocation {
    if (row.root_id !== null && row.relative_path !== null) {
        return LinkLocation.rooted(row.root_id as Id<'LibraryRoot'>, row.relative_path);
    }
    if (row.absolute_path !== null) {
        return LinkLocation.absolute(row.absolute_path);
    }
    throw new Error(`File link ${row.id} has no location.`);
}

export function fileLinkOf(row: FileLinkRow): FileLink {
    return FileLink.restore({
        id: row.id as Id<'FileLink'>,
        location: locationOf(row),
        isDirectory: row.is_directory === 1,
        kind: FileLinkRows.kind(row.kind),
        label: row.label,
        version: row.version,
        target: FileLinkRows.target(row),
        addedAt: Instant.of(row.added_at),
    });
}

function params(link: FileLink): SqlParams {
    const state = link.toState();
    const target = state.target;
    return {
        id: state.id,
        rootId: state.location.kind === 'rooted' ? state.location.rootId : null,
        relativePath: state.location.kind === 'rooted' ? state.location.relativePath : null,
        absolutePath: state.location.kind === 'absolute' ? state.location.absolutePath : null,
        isDirectory: state.isDirectory ? 1 : 0,
        kind: state.kind,
        label: state.label,
        version: state.version,
        songId: target.type === LinkTargetType.Song ? target.id : null,
        stageId: target.type === LinkTargetType.Stage ? target.id : null,
        releaseId: target.type === LinkTargetType.Release ? target.id : null,
        planStepId: target.type === LinkTargetType.PlanStep ? target.id : null,
        shootId: target.type === LinkTargetType.Shoot ? target.id : null,
        addedAt: state.addedAt.toString(),
    };
}

export class SqliteFileLinkRepository implements FileLinkRepository {
    constructor(private readonly database: SqliteDatabase) {}

    add(link: FileLink): void {
        this.database.run(
            `INSERT INTO file_links (id, root_id, relative_path, absolute_path, is_directory, kind, label, version, song_id, stage_id, release_id,
                plan_step_id, shoot_id, added_at)
                VALUES (:id, :rootId, :relativePath, :absolutePath, :isDirectory, :kind, :label, :version, :songId, :stageId, :releaseId,
                :planStepId, :shootId, :addedAt)`,
            params(link),
        );
    }

    save(link: FileLink): void {
        const changed = this.database.run(
            `UPDATE file_links SET root_id = :rootId, relative_path = :relativePath, absolute_path = :absolutePath, is_directory = :isDirectory,
                kind = :kind, label = :label, version = :version, song_id = :songId, stage_id = :stageId, release_id = :releaseId,
                plan_step_id = :planStepId, shoot_id = :shootId, added_at = :addedAt WHERE id = :id`,
            params(link),
        );
        if (changed === 0) {
            throw new NotFound(NotFoundSubject.File, link.id());
        }
    }

    remove(link: FileLink): void {
        this.database.run('DELETE FROM file_links WHERE id = :id', { id: link.id() });
    }

    get(id: Id<'FileLink'>): FileLink {
        const row = this.database.get<FileLinkRow>(`${SELECT} WHERE id = :id`, { id });
        if (row === undefined) {
            throw new NotFound(NotFoundSubject.File, id);
        }
        return fileLinkOf(row);
    }

    ofTarget(target: LinkTarget): FileLink[] {
        return this.where(`${TARGET_COLUMN[target.type]} = :id`, { id: target.id });
    }

    underRoot(rootId: Id<'LibraryRoot'>): FileLink[] {
        return this.where('root_id = :root', { root: rootId });
    }

    withoutRoot(): FileLink[] {
        return this.where('root_id IS NULL', {});
    }

    all(): FileLink[] {
        return this.database.all<FileLinkRow>(`${SELECT} ${ORDER}`).map(fileLinkOf);
    }

    private where(condition: string, values: SqlParams): FileLink[] {
        return this.database.all<FileLinkRow>(`${SELECT} WHERE ${condition} ${ORDER}`, values).map(fileLinkOf);
    }
}
