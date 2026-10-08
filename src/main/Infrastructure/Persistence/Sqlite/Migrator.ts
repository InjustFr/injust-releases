import type { Clock } from '../../../Application/Clock';
import { DatabaseFromNewerApp } from './Exception/DatabaseFromNewerApp';
import { MigrationBrokeIntegrity } from './Exception/MigrationBrokeIntegrity';
import type { Migration } from './Migration';
import type { Snapshots } from './Snapshots';
import type { SqliteDatabase } from './SqliteDatabase';

export interface MigrationReport {
    from: number;
    to: number;
    applied: number[];
    snapshot: string | null;
}

export class Migrator {
    constructor(
        private readonly clock: Clock,
        private readonly snapshots: Snapshots | null,
    ) {}

    static currentVersion(database: SqliteDatabase): number {
        Migrator.ensureHistory(database);
        return database.get<{ version: number | null }>('SELECT max(version) AS version FROM schema_migrations')?.version ?? 0;
    }

    migrate(database: SqliteDatabase, migrations: readonly Migration[], target: number | null = null): MigrationReport {
        const current = Migrator.currentVersion(database);
        const latest = migrations.at(-1)?.version ?? 0;
        if (current > latest) {
            throw new DatabaseFromNewerApp(current, latest);
        }
        const goal = target ?? latest;
        const pending = migrations.filter((migration) => migration.version > current && migration.version <= goal);
        if (pending.length === 0) {
            return { from: current, to: current, applied: [], snapshot: null };
        }
        const snapshot =
            current > 0 && this.snapshots !== null
                ? this.snapshots.take(database, 'before-migration', `${String(current)}-${String(goal)}`)
                : null;
        database.exec('PRAGMA foreign_keys = OFF');
        try {
            this.applyAll(database, pending);
        } finally {
            database.exec('PRAGMA foreign_keys = ON');
        }
        return { from: current, to: pending.at(-1)?.version ?? current, applied: pending.map((migration) => migration.version), snapshot };
    }

    private applyAll(database: SqliteDatabase, pending: readonly Migration[]): void {
        database.exec('BEGIN IMMEDIATE');
        try {
            for (const migration of pending) {
                database.exec(migration.sql);
                database.once('INSERT INTO schema_migrations (version, name, applied_at) VALUES (:version, :name, :appliedAt)', {
                    version: migration.version,
                    name: migration.name,
                    appliedAt: this.clock.now().toString(),
                });
            }
            const violations = database.all<Record<string, unknown>>('PRAGMA foreign_key_check');
            if (violations.length > 0) {
                throw new MigrationBrokeIntegrity(violations.map((row) => ({ ...row })));
            }
            database.exec('COMMIT');
        } catch (error) {
            database.exec('ROLLBACK');
            throw error;
        }
    }

    private static ensureHistory(database: SqliteDatabase): void {
        database.exec(
            'CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL) STRICT',
        );
    }
}
