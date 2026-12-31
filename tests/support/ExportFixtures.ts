import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ExportTables } from '../../src/main/Data/Infrastructure/Persistence/Sqlite/ExportTables';
import { Migrator } from '../../src/main/Shared/Infrastructure/Persistence/Sqlite/Migrator';
import { SCHEMA_MIGRATIONS } from '../../src/main/Shared/Infrastructure/Persistence/Sqlite/SchemaMigrations';
import { SqliteDatabase } from '../../src/main/Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';
import { FrozenClock } from './FrozenClock';

export interface ExportFixture {
    schemaVersion: number;
    tables: Record<string, Record<string, unknown>[]>;
}

export const EXPORT_FIXTURES = join(import.meta.dirname, 'exports');

export function exportFixture(name: string): ExportFixture {
    return JSON.parse(readFileSync(join(EXPORT_FIXTURES, name), 'utf8')) as ExportFixture;
}

export function loadExport(database: SqliteDatabase, document: ExportFixture): void {
    database.exec('BEGIN');
    database.exec('PRAGMA defer_foreign_keys = ON');
    for (const table of ExportTables.at(document.schemaVersion)) {
        database.exec(`DELETE FROM ${table}`);
        for (const row of document.tables[table] ?? []) {
            const columns = Object.keys(row);
            database.run(
                `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map((column) => `:${column}`).join(', ')})`,
                row as Record<string, string | number | null>,
            );
        }
    }
    database.exec('COMMIT');
}

export function databaseAt(path: string, name: string): void {
    const document = exportFixture(name);
    const database = SqliteDatabase.open(path);
    try {
        new Migrator(new FrozenClock(), null).migrate(database, SCHEMA_MIGRATIONS, document.schemaVersion);
        loadExport(database, document);
    } finally {
        database.close();
    }
}
