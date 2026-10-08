import { existsSync, renameSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { BootNoticeView } from '../../../contract/views';
import type { Clock } from '../../Application/Clock';
import type { Logger } from '../../Application/Logger';
import { ExportDocument } from '../../Domain/Data/ExportDocument';
import { NotAnExport } from '../../Domain/Data/Exception/NotAnExport';
import { DomainException } from '../../Domain/Shared/Exception/DomainException';
import { NodeExportReader } from '../Backup/NodeExportReader';
import { JsonPendingRestore } from './JsonPendingRestore';
import { DatabaseDamaged } from './Sqlite/Exception/DatabaseDamaged';
import { ExportTables } from './Sqlite/ExportTables';
import { Migrator } from './Sqlite/Migrator';
import { LATEST_SCHEMA_VERSION, SCHEMA_MIGRATIONS } from './Sqlite/SchemaMigrations';
import { Snapshots } from './Sqlite/Snapshots';
import { SqliteDatabase } from './Sqlite/SqliteDatabase';

const SIDECARS = ['-wal', '-shm'] as const;

export class RestoreBrokeIntegrity extends Error {
    constructor(readonly report: readonly unknown[]) {
        super(`The restored database failed its checks: ${JSON.stringify(report.slice(0, 5))}`);
        this.name = 'RestoreBrokeIntegrity';
    }
}

function remove(path: string): void {
    for (const file of [path, ...SIDECARS.map((suffix) => `${path}${suffix}`)]) {
        rmSync(file, { force: true });
    }
}

export class SqliteRestorer {
    private readonly pointer: JsonPendingRestore;

    constructor(
        private readonly databasePath: string,
        private readonly userDataDir: string,
        private readonly clock: Clock,
        private readonly logger: Logger,
    ) {
        this.pointer = new JsonPendingRestore(userDataDir);
    }

    applyPending(): BootNoticeView | null {
        const source = this.pointer.read();
        if (source === null) {
            return null;
        }
        const stamp = this.clock.now().toString().replace(/[-:]/g, '').slice(0, 15);
        const temporary = join(this.userDataDir, `restore-${stamp}.sqlite`);
        try {
            const document = ExportDocument.of(new NodeExportReader().read(source), LATEST_SCHEMA_VERSION, basename(source));
            remove(temporary);
            this.build(temporary, document, basename(source));
            const snapshot = this.setAside(stamp);
            remove(this.databasePath);
            renameSync(temporary, this.databasePath);
            this.logger.info(`Restored ${String(document.rowCount())} rows from ${source}`);
            return { type: 'restored', rows: document.rowCount(), snapshot };
        } catch (error) {
            remove(temporary);
            if (error instanceof DomainException) {
                return { type: 'restore_failed', error: { type: error.key, params: { ...error.params }, violations: [] } };
            }
            this.logger.error('Restore failed', error);
            return { type: 'restore_failed', error: { type: 'shared.unexpected', params: {}, violations: [] } };
        } finally {
            this.pointer.clear();
        }
    }

    private setAside(stamp: string): string | null {
        if (!existsSync(this.databasePath)) {
            return null;
        }
        let live: SqliteDatabase;
        try {
            live = SqliteDatabase.open(this.databasePath);
        } catch (error) {
            if (!(error instanceof DatabaseDamaged)) {
                throw error;
            }
            const corrupt = join(this.userDataDir, `injust-releases.corrupt-${stamp}.sqlite`);
            renameSync(this.databasePath, corrupt);
            return basename(corrupt);
        }
        try {
            return basename(new Snapshots(join(this.userDataDir, 'snapshots'), this.clock).take(live, 'before-restore'));
        } finally {
            live.close();
        }
    }

    private build(path: string, document: ExportDocument, name: string): void {
        const database = SqliteDatabase.open(path);
        try {
            const migrator = new Migrator(this.clock, null);
            migrator.migrate(database, SCHEMA_MIGRATIONS, document.schemaVersion());
            this.load(database, document, name);
            migrator.migrate(database, SCHEMA_MIGRATIONS);
            const violations = database.all<Record<string, unknown>>('PRAGMA foreign_key_check');
            const integrity = database.all<{ integrity_check: string }>('PRAGMA integrity_check').map((row) => row.integrity_check);
            if (violations.length > 0 || integrity.length !== 1 || integrity[0] !== 'ok') {
                throw new RestoreBrokeIntegrity([...violations.map((row) => ({ ...row })), ...integrity]);
            }
        } finally {
            database.close();
        }
    }

    private load(database: SqliteDatabase, document: ExportDocument, name: string): void {
        const tables = document.tables();
        database.exec('BEGIN IMMEDIATE');
        try {
            database.exec('PRAGMA defer_foreign_keys = ON');
            for (const name of Object.keys(tables)) {
                if (!ExportTables.isTable(name)) {
                    throw new NotAnExport(name);
                }
            }
            for (const table of Object.keys(tables).filter((name) => ExportTables.isTable(name))) {
                const columns = new Set(ExportTables.columns(database, table));
                database.exec(`DELETE FROM ${table}`);
                for (const row of tables[table] ?? []) {
                    const keys = Object.keys(row);
                    if (keys.length === 0 || keys.some((key) => !columns.has(key))) {
                        throw new NotAnExport(name);
                    }
                    const sql = `INSERT INTO ${table} (${keys.map((key) => `"${key}"`).join(', ')}) VALUES (${keys.map((_, index) => `:v${String(index)}`).join(', ')})`;
                    database.once(sql, Object.fromEntries(keys.map((key, index) => [`v${String(index)}`, row[key] ?? null])));
                }
            }
            database.exec('COMMIT');
        } catch (error) {
            database.exec('ROLLBACK');
            throw error;
        }
    }
}
