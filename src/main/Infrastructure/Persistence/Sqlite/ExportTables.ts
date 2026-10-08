import type { ExportShape } from '../../../Domain/Data/ExportDocument';
import { LATEST_SCHEMA_VERSION } from './SchemaMigrations';
import type { SqliteDatabase } from './SqliteDatabase';

export const EXPORT_TABLES = ['library_roots', 'songs', 'stages', 'releases', 'tracks', 'plan_steps', 'file_links', 'preferences'] as const;
export type ExportTable = (typeof EXPORT_TABLES)[number];

export const EXPORT_SHAPE: ExportShape = { latestSchemaVersion: LATEST_SCHEMA_VERSION, tables: EXPORT_TABLES };

const ORDER: Readonly<Record<ExportTable, string>> = {
    library_roots: 'position, id',
    songs: 'created_at, id',
    stages: 'song_id, position, id',
    releases: 'created_at, id',
    tracks: 'release_id, position',
    plan_steps: 'release_id, position, id',
    file_links: 'added_at, id',
    preferences: 'id',
};

export const ExportTables = {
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
