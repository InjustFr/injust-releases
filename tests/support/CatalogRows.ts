import { newId } from '../../src/main/Shared/Domain/Id';
import type { SqliteDatabase } from '../../src/main/Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

const CREATED_AT = '2026-10-01T08:00:00.000Z';

export interface ReleaseRow {
    title: string;
    type: 'single' | 'ep' | 'album';
    releaseOn: string | null;
    parentId: string | null;
}

export interface LinkRow {
    kind: string;
    target: { type: 'song' | 'stage' | 'release' | 'plan_step'; id: string };
    path: string;
}

const TARGET_COLUMNS = { song: 'song_id', stage: 'stage_id', release: 'release_id', plan_step: 'plan_step_id' } as const;

export class CatalogRows {
    constructor(private readonly database: SqliteDatabase) {}

    release(row: Partial<ReleaseRow> & Pick<ReleaseRow, 'title'>): string {
        const id = newId<'Release'>();
        this.database.run(
            `INSERT INTO releases (id, title, type, release_on, parent_id, tone, created_at, updated_at)
                VALUES (:id, :title, :type, :releaseOn, :parentId, 'berry', :createdAt, :createdAt)`,
            {
                id,
                title: row.title,
                type: row.type ?? 'ep',
                releaseOn: row.releaseOn ?? null,
                parentId: row.parentId ?? null,
                createdAt: CREATED_AT,
            },
        );
        return id;
    }

    tracks(releaseId: string, songIds: readonly string[]): void {
        songIds.forEach((songId, index) => {
            this.database.run(
                'INSERT INTO tracks (release_id, song_id, position, added_at) VALUES (:release, :song, :position, :addedAt)',
                {
                    release: releaseId,
                    song: songId,
                    position: index + 1,
                    addedAt: CREATED_AT,
                },
            );
        });
    }

    tracklist(releaseId: string): { songId: string; position: number }[] {
        return this.database
            .all<{ song_id: string; position: number }>(
                'SELECT song_id, position FROM tracks WHERE release_id = :release ORDER BY position',
                {
                    release: releaseId,
                },
            )
            .map((row) => ({ songId: row.song_id, position: row.position }));
    }

    releaseFacts(releaseId: string): { parentId: string | null; updatedAt: string } | null {
        const row = this.database.get<{ parent_id: string | null; updated_at: string }>(
            'SELECT parent_id, updated_at FROM releases WHERE id = :id',
            { id: releaseId },
        );
        return row === undefined ? null : { parentId: row.parent_id, updatedAt: row.updated_at };
    }

    link(row: LinkRow): string {
        const id = newId<'FileLink'>();
        this.database.run(
            `INSERT INTO file_links (id, absolute_path, is_directory, kind, ${TARGET_COLUMNS[row.target.type]}, added_at)
                VALUES (:id, :path, 0, :kind, :target, :addedAt)`,
            { id, path: row.path, kind: row.kind, target: row.target.id, addedAt: CREATED_AT },
        );
        return id;
    }

    root(name: string, path: string): string {
        const id = newId<'LibraryRoot'>();
        this.database.run('INSERT INTO library_roots (id, name, path, position, created_at) VALUES (:id, :name, :path, 0, :createdAt)', {
            id,
            name,
            path,
            createdAt: CREATED_AT,
        });
        return id;
    }

    rootedLink(row: Omit<LinkRow, 'path'> & { rootId: string; relativePath: string }): string {
        const id = newId<'FileLink'>();
        this.database.run(
            `INSERT INTO file_links (id, root_id, relative_path, is_directory, kind, ${TARGET_COLUMNS[row.target.type]}, added_at)
                VALUES (:id, :root, :relative, 0, :kind, :target, :addedAt)`,
            { id, root: row.rootId, relative: row.relativePath, kind: row.kind, target: row.target.id, addedAt: CREATED_AT },
        );
        return id;
    }

    linkTarget(linkId: string): { songId: string | null; stageId: string | null } | null {
        const row = this.database.get<{ song_id: string | null; stage_id: string | null }>(
            'SELECT song_id, stage_id FROM file_links WHERE id = :id',
            { id: linkId },
        );
        return row === undefined ? null : { songId: row.song_id, stageId: row.stage_id };
    }

    coverLinkId(releaseId: string): string | null {
        return (
            this.database.get<{ cover_link_id: string | null }>('SELECT cover_link_id FROM releases WHERE id = :id', { id: releaseId })
                ?.cover_link_id ?? null
        );
    }

    unlink(linkId: string): void {
        this.database.run('DELETE FROM file_links WHERE id = :id', { id: linkId });
    }

    stepStatus(releaseId: string, key: string, status: string): void {
        this.database.run('UPDATE plan_steps SET status = :status WHERE release_id = :release AND template_key = :key', {
            status,
            release: releaseId,
            key,
        });
    }

    planSteps(releaseId: string): number {
        return (
            this.database.get<{ count: number }>('SELECT count(*) AS count FROM plan_steps WHERE release_id = :release', {
                release: releaseId,
            })?.count ?? 0
        );
    }

    count(table: 'songs' | 'stages' | 'tracks' | 'file_links' | 'releases' | 'plan_steps'): number {
        return this.database.get<{ count: number }>(`SELECT count(*) AS count FROM ${table}`)?.count ?? 0;
    }
}
