import type { ExportShape } from '../../../Domain/ExportDocument';
import { LATEST_SCHEMA_VERSION } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SchemaMigrations';
import {
    FOOTAGE_SCHEMA_VERSION,
    PUBLISHING_SCHEMA_VERSION,
    RELEASE_SHEET_SCHEMA_VERSION,
    SERIES_SCHEMA_VERSION,
    SHOOTS_SCHEMA_VERSION,
    STATS_SCHEMA_VERSION,
} from '../../../../Shared/Infrastructure/Persistence/Sqlite/SchemaVersions';
import type { SqliteDatabase } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

export const EXPORT_TABLES = [
    'library_roots',
    'songs',
    'stages',
    'releases',
    'tracks',
    'plan_steps',
    'shoots',
    'series',
    'file_links',
    'promotion_marks',
    'posts',
    'stat_imports',
    'stat_rows',
    'stat_aliases',
    'contributors',
    'song_writers',
    'song_credits',
    'clips',
    'preferences',
] as const;
export type ExportTable = (typeof EXPORT_TABLES)[number];

export const EXPORT_TABLES_SINCE: Readonly<Record<ExportTable, number>> = {
    library_roots: 1,
    songs: 1,
    stages: 1,
    releases: 1,
    tracks: 1,
    plan_steps: 1,
    shoots: SHOOTS_SCHEMA_VERSION,
    series: SERIES_SCHEMA_VERSION,
    file_links: 1,
    promotion_marks: PUBLISHING_SCHEMA_VERSION,
    posts: PUBLISHING_SCHEMA_VERSION,
    stat_imports: STATS_SCHEMA_VERSION,
    stat_rows: STATS_SCHEMA_VERSION,
    stat_aliases: STATS_SCHEMA_VERSION,
    contributors: RELEASE_SHEET_SCHEMA_VERSION,
    song_writers: RELEASE_SHEET_SCHEMA_VERSION,
    song_credits: RELEASE_SHEET_SCHEMA_VERSION,
    clips: FOOTAGE_SCHEMA_VERSION,
    preferences: 1,
};

const ORDER: Readonly<Record<ExportTable, string>> = {
    library_roots: 'position, id',
    songs: 'created_at, id',
    stages: 'song_id, position, id',
    releases: 'created_at, id',
    tracks: 'release_id, position',
    plan_steps: 'release_id, position, id',
    shoots: 'day, created_at, id',
    series: 'created_at, id',
    file_links: 'added_at, id',
    promotion_marks: 'song_id, day, id',
    posts: 'day, created_at, id',
    stat_imports: 'imported_at, id',
    stat_rows: 'import_id, id',
    stat_aliases: 'source, external_key',
    contributors: 'created_at, id',
    song_writers: 'song_id, position',
    song_credits: 'song_id, position, id',
    clips: 'link_id',
    preferences: 'id',
};

export const ExportTables = {
    at(version: number): ExportTable[] {
        return EXPORT_TABLES.filter((table) => EXPORT_TABLES_SINCE[table] <= version);
    },

    isTable(name: string): name is ExportTable {
        return (EXPORT_TABLES as readonly string[]).includes(name);
    },

    columns(database: SqliteDatabase, table: ExportTable): string[] {
        return database.all<{ name: string }>(`SELECT name FROM pragma_table_info('${table}') ORDER BY cid`).map((column) => column.name);
    },

    rows(database: SqliteDatabase, table: ExportTable): Record<string, unknown>[] {
        const columns = ExportTables.columns(database, table);
        return database.all<Record<string, unknown>>(`SELECT * FROM ${table} ORDER BY ${ORDER[table]}`).map((row) => {
            const copy: Record<string, unknown> = {};
            for (const column of columns) {
                copy[column] = row[column] ?? null;
            }
            return copy;
        });
    },
};

export const EXPORT_SHAPE: ExportShape = { latestSchemaVersion: LATEST_SCHEMA_VERSION, tablesAt: (version) => ExportTables.at(version) };
