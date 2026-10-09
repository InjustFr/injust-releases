import { existsSync, renameSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { Clock } from '../../Application/Clock';
import type { Logger } from '../../Application/Logger';
import { ExportDocument } from '../../Domain/Data/ExportDocument';
import { NotAnExport } from '../../Domain/Data/Exception/NotAnExport';
import { NodeExportReader } from '../Backup/NodeExportReader';
import { JsonPendingRestore } from './JsonPendingRestore';
import { DatabaseDamaged } from './Sqlite/Exception/DatabaseDamaged';
import { RestoreBrokeIntegrity } from './Sqlite/Exception/RestoreBrokeIntegrity';
import { EXPORT_SHAPE, ExportTables } from './Sqlite/ExportTables';
import { Migrator } from './Sqlite/Migrator';
import type { TaskSharingRow } from './Sqlite/Rows';
import { SCHEMA_MIGRATIONS } from './Sqlite/SchemaMigrations';
import { Snapshots } from './Sqlite/Snapshots';
import { SqliteDatabase } from './Sqlite/SqliteDatabase';
import { TASK_SHARING_COLUMNS } from './Sqlite/SqliteTaskSharingRepository';

const SIDECARS = ['-wal', '-shm'] as const;

export type RestoreOutcome = { type: 'restored'; rows: number; snapshot: string | null } | { type: 'failed'; error: unknown };

interface InstallBackup {
    readonly enabled: number;
    readonly folder: string | null;
    readonly lastBackupAt: string | null;
    readonly lastBackupError: string | null;
}

const NO_BACKUP: InstallBackup = { enabled: 0, folder: null, lastBackupAt: null, lastBackupError: null };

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

    applyPending(): RestoreOutcome | null {
        const source = this.pointer.read();
        if (source === null) {
            return null;
        }
        const stamp = this.clock.now().toString().replace(/[-:]/g, '').slice(0, 15);
        const temporary = join(this.userDataDir, `restore-${stamp}.sqlite`);
        try {
            const fileName = basename(source);
            const document = ExportDocument.of(new NodeExportReader().read(source), EXPORT_SHAPE, fileName);
            remove(temporary);
            this.build(temporary, document, fileName, this.installBackup(), this.installTaskSharing());
            const snapshot = this.setAside(stamp);
            remove(this.databasePath);
            renameSync(temporary, this.databasePath);
            this.logger.info(`Restored ${String(document.rowCount())} rows from ${source}`);
            return { type: 'restored', rows: document.rowCount(), snapshot };
        } catch (error) {
            remove(temporary);
            return { type: 'failed', error };
        } finally {
            this.pointer.clear();
        }
    }

    private installBackup(): InstallBackup {
        if (!existsSync(this.databasePath)) {
            return NO_BACKUP;
        }
        try {
            const live = SqliteDatabase.open(this.databasePath);
            try {
                const row = live.get<{
                    backup_enabled: number;
                    backup_folder: string | null;
                    last_backup_at: string | null;
                    last_backup_error: string | null;
                }>('SELECT backup_enabled, backup_folder, last_backup_at, last_backup_error FROM preferences WHERE id = 1');
                return row === undefined
                    ? NO_BACKUP
                    : {
                          enabled: row.backup_enabled === 1 && row.backup_folder !== null ? 1 : 0,
                          folder: row.backup_folder,
                          lastBackupAt: row.last_backup_at,
                          lastBackupError: row.last_backup_error,
                      };
            } finally {
                live.close();
            }
        } catch {
            return NO_BACKUP;
        }
    }

    private installTaskSharing(): TaskSharingRow | null {
        if (!existsSync(this.databasePath)) {
            return null;
        }
        try {
            const live = SqliteDatabase.open(this.databasePath);
            try {
                const table = live.get<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'task_sharing'");
                return table === undefined
                    ? null
                    : (live.get<TaskSharingRow>(`SELECT ${TASK_SHARING_COLUMNS} FROM task_sharing WHERE id = 1`) ?? null);
            } finally {
                live.close();
            }
        } catch {
            return null;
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

    private build(path: string, document: ExportDocument, fileName: string, backup: InstallBackup, sharing: TaskSharingRow | null): void {
        const database = SqliteDatabase.open(path);
        try {
            const migrator = new Migrator(this.clock, null);
            migrator.migrate(database, SCHEMA_MIGRATIONS, document.schemaVersion());
            this.load(database, document, fileName);
            migrator.migrate(database, SCHEMA_MIGRATIONS);
            this.keepInstallBackup(database, backup);
            this.keepInstallTaskSharing(database, sharing);
            const violations = database.all<Record<string, unknown>>('PRAGMA foreign_key_check');
            const integrity = database.all<{ integrity_check: string }>('PRAGMA integrity_check').map((row) => row.integrity_check);
            if (violations.length > 0 || integrity.length !== 1 || integrity[0] !== 'ok') {
                throw new RestoreBrokeIntegrity([...violations.map((row) => ({ ...row })), ...integrity]);
            }
        } finally {
            database.close();
        }
    }

    private keepInstallBackup(database: SqliteDatabase, backup: InstallBackup): void {
        database.exec("INSERT OR IGNORE INTO preferences (id, language, appearance, backup_enabled) VALUES (1, NULL, 'system', 0)");
        database.run(
            `UPDATE preferences SET backup_enabled = :enabled, backup_folder = :folder, last_backup_at = :lastBackupAt,
                last_backup_error = :lastBackupError WHERE id = 1`,
            { ...backup },
        );
    }

    private keepInstallTaskSharing(database: SqliteDatabase, sharing: TaskSharingRow | null): void {
        database.exec('DELETE FROM task_sharing');
        if (sharing === null) {
            return;
        }
        database.run(
            `INSERT INTO task_sharing (id, ${TASK_SHARING_COLUMNS}) VALUES (1, :enabled, :instance_id, :feed_seq, :journal_epoch,
                :applied_through, :last_feed_at, :last_seen_at, :last_applied_at, :last_applied_count, :refusals, :last_error)`,
            { ...sharing },
        );
    }

    private load(database: SqliteDatabase, document: ExportDocument, fileName: string): void {
        const tables = document.tables();
        database.exec('BEGIN IMMEDIATE');
        try {
            database.exec('PRAGMA defer_foreign_keys = ON');
            for (const table of ExportTables.at(document.schemaVersion())) {
                const columns = new Set(ExportTables.columns(database, table));
                database.exec(`DELETE FROM ${table}`);
                for (const row of tables[table] ?? []) {
                    const keys = Object.keys(row);
                    if (keys.length === 0 || keys.some((key) => !columns.has(key))) {
                        throw new NotAnExport(fileName);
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
