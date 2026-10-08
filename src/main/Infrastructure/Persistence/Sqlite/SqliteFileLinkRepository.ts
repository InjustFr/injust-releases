import { FileLink } from '../../../Domain/Library/FileLink';
import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import { FILE_KINDS } from '../../../Domain/Library/FileKind';
import { LinkLocation } from '../../../Domain/Library/LinkLocation';
import { LinkTargetType, type LinkTarget } from '../../../Domain/Library/LinkTarget';
import { NotFound, NotFoundSubject } from '../../../Domain/Shared/Exception/NotFound';
import type { Id } from '../../../Domain/Shared/Id';
import { Instant } from '../../../Domain/Shared/Instant';
import type { FileLinkRow } from './Rows';
import { RowValues } from './RowValues';
import type { SqliteDatabase, SqlParams } from './SqliteDatabase';

const SELECT = `SELECT id, root_id, relative_path, absolute_path, is_directory, kind, label, version, song_id, stage_id, release_id, plan_step_id,
    added_at FROM file_links`;
const ORDER = 'ORDER BY added_at, id';

const TARGET_COLUMN: Readonly<Record<LinkTargetType, string>> = {
    [LinkTargetType.Song]: 'song_id',
    [LinkTargetType.Stage]: 'stage_id',
    [LinkTargetType.Release]: 'release_id',
    [LinkTargetType.PlanStep]: 'plan_step_id',
};

function targetOf(row: FileLinkRow): LinkTarget {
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
        kind: RowValues.oneOf(row.kind, FILE_KINDS, 'file kind'),
        label: row.label,
        version: row.version,
        target: targetOf(row),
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
        addedAt: state.addedAt.toString(),
    };
}

export class SqliteFileLinkRepository implements FileLinkRepository {
    constructor(private readonly database: SqliteDatabase) {}

    add(link: FileLink): void {
        this.database.run(
            `INSERT INTO file_links (id, root_id, relative_path, absolute_path, is_directory, kind, label, version, song_id, stage_id, release_id,
                plan_step_id, added_at)
                VALUES (:id, :rootId, :relativePath, :absolutePath, :isDirectory, :kind, :label, :version, :songId, :stageId, :releaseId,
                :planStepId, :addedAt)`,
            params(link),
        );
    }

    save(link: FileLink): void {
        const changed = this.database.run(
            `UPDATE file_links SET root_id = :rootId, relative_path = :relativePath, absolute_path = :absolutePath, is_directory = :isDirectory,
                kind = :kind, label = :label, version = :version, song_id = :songId, stage_id = :stageId, release_id = :releaseId,
                plan_step_id = :planStepId, added_at = :addedAt WHERE id = :id`,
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

    ofSong(songId: Id<'Song'>): FileLink[] {
        return this.where('song_id = :song OR stage_id IN (SELECT id FROM stages WHERE song_id = :song)', { song: songId });
    }

    underRoot(rootId: Id<'LibraryRoot'>): FileLink[] {
        return this.where('root_id = :root', { root: rootId });
    }

    withoutRoot(): FileLink[] {
        return this.where('root_id IS NULL', {});
    }

    atLocation(location: LinkLocation): FileLink[] {
        if (location.kind === 'absolute') {
            return this.where('root_id IS NULL AND absolute_path = :path', { path: location.absolutePath });
        }
        return this.where('root_id = :root AND relative_path = :path', { root: location.rootId, path: location.relativePath });
    }

    all(): FileLink[] {
        return this.database.all<FileLinkRow>(`${SELECT} ${ORDER}`).map(fileLinkOf);
    }

    private where(condition: string, values: SqlParams): FileLink[] {
        return this.database.all<FileLinkRow>(`${SELECT} WHERE ${condition} ${ORDER}`, values).map(fileLinkOf);
    }
}
