import type { FileKind } from '../../../Domain/FileKind';
import { LibraryPath } from '../../../Domain/LibraryPath';
import type { LinkTarget } from '../../../Domain/LinkTarget';
import type { Id } from '../../../../Shared/Domain/Id';
import { FileLinkRows } from './FileLinkRows';
import type { LinkPathRow } from '../../../../Shared/Infrastructure/Persistence/Sqlite/Rows';
import type { SqliteDatabase } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

export interface LinkLocationFacts {
    readonly id: Id<'FileLink'>;
    readonly kind: FileKind;
    readonly target: LinkTarget;
    readonly path: string;
    readonly isDirectory: boolean;
}

const SELECT = `SELECT file_links.id, file_links.kind, file_links.song_id, file_links.stage_id, file_links.release_id, file_links.plan_step_id,
    file_links.shoot_id, file_links.is_directory, file_links.absolute_path, file_links.relative_path, library_roots.path AS root_path
    FROM file_links LEFT JOIN library_roots ON library_roots.id = file_links.root_id`;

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
    return {
        id: row.id as Id<'FileLink'>,
        kind: FileLinkRows.kind(row.kind),
        target: FileLinkRows.target(row),
        path: pathOf(row),
        isDirectory: row.is_directory === 1,
    };
}

export class SqliteLinkPaths {
    constructor(private readonly database: SqliteDatabase) {}

    get(linkId: Id<'FileLink'>): LinkLocationFacts | null {
        const row = this.database.get<LinkPathRow>(`${SELECT} WHERE file_links.id = :id`, { id: linkId });
        return row === undefined ? null : factsOf(row);
    }
}
