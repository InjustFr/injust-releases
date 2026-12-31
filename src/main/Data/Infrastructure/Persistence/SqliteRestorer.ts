import { existsSync, renameSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { Clock } from '../../../Shared/Application/Clock';
import type { Logger } from '../../../Shared/Application/Logger';
import { ExportDocument } from '../../Domain/ExportDocument';
import { NotAnExport } from '../../Domain/Exception/NotAnExport';
import { NodeExportReader } from '../Backup/NodeExportReader';
import { JsonPendingRestore } from './JsonPendingRestore';
import { DatabaseDamaged } from '../../../Shared/Infrastructure/Persistence/Sqlite/Exception/DatabaseDamaged';
import { RestoreBrokeIntegrity } from './Sqlite/Exception/RestoreBrokeIntegrity';
import { EXPORT_SHAPE, ExportTables } from './Sqlite/ExportTables';
import { Migrator } from '../../../Shared/Infrastructure/Persistence/Sqlite/Migrator';
import type { MossyDewLinkRow, TaskSharingRow } from '../../../Shared/Infrastructure/Persistence/Sqlite/Rows';
import { SCHEMA_MIGRATIONS } from '../../../Shared/Infrastructure/Persistence/Sqlite/SchemaMigrations';
import { Snapshots } from '../../../Shared/Infrastructure/Persistence/Sqlite/Snapshots';
import { SqliteDatabase } from '../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

const SIDECARS = ['-wal', '-shm'] as const;

export type RestoreOutcome = { type: 'restored'; rows: number; snapshot: string | null } | { type: 'failed'; error: unknown };

interface InstallBackup {
    readonly enabled: number;
    readonly folder: string | null;
    readonly lastBackupAt: string | null;
    readonly lastBackupError: string | null;
}

interface InstallTaskSharing {
    readonly row: TaskSharingRow | null;
    readonly links: readonly MossyDewLinkRow[];
    readonly connections: readonly ConnectionRow[];
}

type ConnectionRow = Record<string, string | number | null>;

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

    private installTaskSharing(): InstallTaskSharing {
        const none: InstallTaskSharing = { row: null, links: [], connections: [] };
        if (!existsSync(this.databasePath)) {
            return none;
        }
        try {
            const live = SqliteDatabase.open(this.databasePath);
            try {
                const rows = <T>(table: string): T[] =>
                    live.get('SELECT name FROM sqlite_master WHERE type = :type AND name = :table', { type: 'table', table }) === undefined
                        ? []
                        : live.all<T>(`SELECT * FROM ${table}`);
                return {
                    row: rows<TaskSharingRow>('task_sharing')[0] ?? null,
                    links: rows<MossyDewLinkRow>('mossydew_links'),
                    connections: rows<ConnectionRow>('stats_connections'),
                };
            } finally {
                live.close();
            }
        } catch {
            return none;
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

    private build(path: string, document: ExportDocument, fileName: string, backup: InstallBackup, sharing: InstallTaskSharing): void {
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

    private keepInstallTaskSharing(database: SqliteDatabase, sharing: InstallTaskSharing): void {
        database.exec('DELETE FROM task_sharing');
        database.exec('DELETE FROM mossydew_links');
        const insert = (table: string, row: TaskSharingRow | MossyDewLinkRow | ConnectionRow): void => {
            const columns = Object.keys(row);
            database.run(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map((column) => `:${column}`).join(', ')})`, {
                ...row,
            });
        };
        if (sharing.row !== null) {
            insert('task_sharing', sharing.row);
        }
        for (const link of sharing.links) {
            insert('mossydew_links', link);
        }
        database.exec('DELETE FROM stats_connections');
        for (const connection of sharing.connections) {
            insert('stats_connections', { ...connection, last_good_at: null });
        }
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
