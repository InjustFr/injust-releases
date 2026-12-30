import { writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Appearance } from '../../../../src/main/Preferences/Domain/Appearance';
import { Instant } from '../../../../src/main/Shared/Domain/Instant';
import { DatabaseDamaged } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/Exception/DatabaseDamaged';
import { Migrator } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/Migrator';
import { LATEST_SCHEMA_VERSION, SCHEMA_MIGRATIONS } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/SchemaMigrations';
import { SqliteDatabase } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';
import { SqliteDatabaseFacts } from '../../../../src/main/Data/Infrastructure/Persistence/Sqlite/SqliteDatabaseFacts';
import { SqlitePreferencesRepository } from '../../../../src/main/Preferences/Infrastructure/Persistence/Sqlite/SqlitePreferencesRepository';
import { SqliteTransaction } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/SqliteTransaction';
import { FrozenClock } from '../../../support/FrozenClock';
import { createTempDir, type TempDir } from '../../../support/TempDir';

describe('SqliteDatabase', () => {
    let dir: TempDir;
    let database: SqliteDatabase;

    beforeEach(() => {
        dir = createTempDir();
        database = SqliteDatabase.open(dir.join('data', 'injust-releases.sqlite'));
        new Migrator(new FrozenClock(), null).migrate(database, SCHEMA_MIGRATIONS);
    });

    afterEach(() => {
        database.close();
        dir.dispose();
    });

    it('opens in WAL mode with foreign keys on, on the SQLite bundled with Electron', () => {
        expect(database.get<{ journal_mode: string }>('PRAGMA journal_mode')?.journal_mode).toBe('wal');
        expect(database.get<{ foreign_keys: number }>('PRAGMA foreign_keys')?.foreign_keys).toBe(1);
        expect(database.get<{ timeout: number }>('PRAGMA busy_timeout')?.timeout).toBe(5000);
        expect(database.get<{ version: string }>('SELECT sqlite_version() AS version')?.version).toBe(process.versions['sqlite']);
    });

    it('enforces foreign keys', () => {
        expect(() =>
            database.run(
                "INSERT INTO stages (id, song_id, template_key, position, status) VALUES ('01J9ZQ3W4X5Y6Z7A8B9C0D1E2F', '01J9ZQ3W4X5Y6Z7A8B9C0D1E2G', 'ideation', 0, 'todo')",
            ),
        ).toThrow(/FOREIGN KEY/);
    });

    it('refuses a file that is not a database', () => {
        const path = dir.join('broken.sqlite');
        writeFileSync(path, 'this is not a database at all, just some text that is long enough to look like a header');
        expect(() => SqliteDatabase.open(path)).toThrow(DatabaseDamaged);
    });

    it('reports its facts', () => {
        const facts = new SqliteDatabaseFacts(database);
        expect(facts.path()).toBe(dir.join('data', 'injust-releases.sqlite'));
        expect(facts.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
        expect(facts.sizeBytes()).toBeGreaterThan(0);
    });

    describe('SqliteTransaction', () => {
        it('commits work and rolls back on a throw', () => {
            const transaction = new SqliteTransaction(database);
            transaction.run(() => database.run("UPDATE preferences SET language = 'fr'"));
            expect(() =>
                transaction.run(() => {
                    database.run("UPDATE preferences SET language = 'en'");
                    throw new Error('stop');
                }),
            ).toThrow('stop');
            expect(database.get('SELECT language FROM preferences')).toEqual({ language: 'fr' });
            expect(database.isTransaction()).toBe(false);
        });

        it('joins a nested run to the outer transaction', () => {
            const transaction = new SqliteTransaction(database);
            expect(() =>
                transaction.run(() => {
                    transaction.run(() => database.run("UPDATE preferences SET language = 'fr'"));
                    expect(database.isTransaction()).toBe(true);
                    throw new Error('outer fails');
                }),
            ).toThrow('outer fails');
            expect(database.get('SELECT language FROM preferences')).toEqual({ language: null });
        });

        it('refuses asynchronous work', () => {
            const transaction = new SqliteTransaction(database);
            expect(() => transaction.run(() => Promise.resolve(1))).toThrow(TypeError);
            expect(database.isTransaction()).toBe(false);
        });
    });

    describe('SqlitePreferencesRepository', () => {
        it('round-trips the preferences', () => {
            const repository = new SqlitePreferencesRepository(database);
            const transaction = new SqliteTransaction(database);
            const preferences = repository.get();
            expect(preferences.language()).toBeNull();
            expect(preferences.appearance()).toBe(Appearance.System);
            preferences.speak('fr');
            preferences.wear('dark');
            preferences.backUpInto('/Users/louis/Nextcloud/Injust/injust-releases-backup');
            preferences.recordBackupFailure(Instant.of('2026-10-08T07:00:00Z'), 'Disk full');
            preferences.completeOnboarding(Instant.of('2026-10-08T07:05:00Z'));
            transaction.run(() => {
                repository.save(preferences);
            });
            expect(repository.get().toState()).toEqual(preferences.toState());
        });

        it('keeps the backup CHECK: enabled needs a folder', () => {
            expect(() => database.run('UPDATE preferences SET backup_enabled = 1, backup_folder = NULL')).toThrow(/CHECK/);
            expect(() => database.run("UPDATE preferences SET appearance = 'sepia'")).toThrow(/CHECK/);
        });
    });
});
