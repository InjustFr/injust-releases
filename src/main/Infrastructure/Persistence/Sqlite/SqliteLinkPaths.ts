import { isFileKind, type FileKind } from '../../../Domain/Library/FileKind';
import { LibraryPath } from '../../../Domain/Library/LibraryPath';
import { LinkTargetType, type LinkTarget } from '../../../Domain/Library/LinkTarget';
import type { Id } from '../../../Domain/Shared/Id';
import type { LinkPathRow } from './Rows';
import type { SqliteDatabase } from './SqliteDatabase';

export interface LinkLocationFacts {
    readonly id: Id<'FileLink'>;
    readonly kind: FileKind;
    readonly target: LinkTarget;
    readonly path: string;
    readonly isDirectory: boolean;
}

const SELECT = `SELECT file_links.id, file_links.kind, file_links.song_id, file_links.stage_id, file_links.release_id, file_links.plan_step_id,
    file_links.is_directory, file_links.absolute_path, file_links.relative_path, library_roots.path AS root_path
    FROM file_links LEFT JOIN library_roots ON library_roots.id = file_links.root_id`;

function targetOf(row: LinkPathRow): LinkTarget {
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

function pathOf(row: LinkPathRow): string {
    if (row.absolute_path !== null) {
        return row.absolute_path;
    }
    if (row.root_path === null || row.relative_path === null) {
        throw new Error(`File link ${row.id} has no location.`);
    }
    return LibraryPath.resolve(row.root_path, row.relative_path);
}

function factsOf(row: LinkPathRow): LinkLocationFacts {
    if (!isFileKind(row.kind)) {
        throw new Error(`Unknown file kind in the database: ${row.kind}`);
    }
    return { id: row.id as Id<'FileLink'>, kind: row.kind, target: targetOf(row), path: pathOf(row), isDirectory: row.is_directory === 1 };
}

export class SqliteLinkPaths {
    constructor(private readonly database: SqliteDatabase) {}

    get(linkId: Id<'FileLink'>): LinkLocationFacts | null {
        const row = this.database.get<LinkPathRow>(`${SELECT} WHERE file_links.id = :id`, { id: linkId });
        return row === undefined ? null : factsOf(row);
    }

    among(linkIds: readonly Id<'FileLink'>[]): LinkLocationFacts[] {
        if (linkIds.length === 0) {
            return [];
        }
        return this.database
            .all<LinkPathRow>(`${SELECT} WHERE file_links.id IN (SELECT value FROM json_each(:ids))`, { ids: JSON.stringify(linkIds) })
            .map(factsOf);
    }
}
