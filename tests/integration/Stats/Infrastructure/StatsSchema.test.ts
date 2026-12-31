import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Migrator } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/Migrator';
import { SCHEMA_MIGRATIONS } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/SchemaMigrations';
import { STATS_SCHEMA_VERSION } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/SchemaVersions';
import { SqliteDatabase } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';
import { FrozenClock } from '../../../support/FrozenClock';
import { createTempDir, type TempDir } from '../../../support/TempDir';

const ID = (n: number): string => `01J9ZQ3W4X5Y6Z7A8B9C0D${String(n).padStart(4, '0')}`;
const AT = '2026-10-01T07:00:00.000Z';
const SHA = (char: string): string => char.repeat(64);

describe('0005_stats.sql (N5, N8, N14)', () => {
    let dir: TempDir;
    let database: SqliteDatabase;

    const importRow = (id: number, sha: string): void => {
        database.run(
            `INSERT INTO stat_imports (id, format, file_name, entry_name, sha256, as_of, period, song_id, row_count, imported_at)
                VALUES (:id, 's4a_songs', 'songs.csv', NULL, :sha, '2026-09-28', '28day', NULL, 0, :at)`,
            { id: ID(id), sha, at: AT },
        );
    };

    const statRow = (id: number, importId: number, key: string, day: string | null, metrics = '{}'): void => {
        database.run(
            `INSERT INTO stat_rows (id, import_id, source, grain, external_key, day, published_at, label, is_video, song_id, post_key, match, metrics)
                VALUES (:id, :importId, 'spotify', 'song_period', :key, :day, NULL, NULL, 0, NULL, NULL, 'none', :metrics)`,
            { id: ID(id), importId: ID(importId), key, day, metrics },
        );
    };

    beforeEach(() => {
        dir = createTempDir();
        database = SqliteDatabase.open(dir.join('db.sqlite'));
        new Migrator(new FrozenClock(), null).migrate(database, SCHEMA_MIGRATIONS);
        database.run("INSERT INTO songs (id, title, created_at, updated_at) VALUES (:id, 'Sans Filet', :at, :at)", { id: ID(1), at: AT });
    });

    afterEach(() => {
        database.close();
        dir.dispose();
    });

    it('is the version STATS_SCHEMA_VERSION names', () => {
        expect(SCHEMA_MIGRATIONS.find((migration) => migration.version === STATS_SCHEMA_VERSION)?.name).toBe('stats');
    });

    it('refuses a second import of the same SHA-256 and a malformed one', () => {
        importRow(10, SHA('a'));
        expect(() => {
            importRow(11, SHA('a'));
        }).toThrow();
        expect(() => {
            importRow(12, SHA('A'));
        }).toThrow();
    });

    it('refuses the same row key twice in one import, with or without a day, and metrics that are not an object', () => {
        importRow(10, SHA('a'));
        statRow(20, 10, 'sans filet|2026-07-10', null);
        expect(() => {
            statRow(21, 10, 'sans filet|2026-07-10', null);
        }).toThrow();
        statRow(22, 10, 'artist', '2026-07-10');
        expect(() => {
            statRow(23, 10, 'artist', '2026-07-10');
        }).toThrow();
        expect(() => {
            statRow(24, 10, 'other', null, '[1]');
        }).toThrow();
    });

    it('needs exactly one target per remembered match, and deleting a song forgets its matches and clears its rows', () => {
        const alias = (key: string, song: string | null, post: string | null, ignored: number): void => {
            database.run(
                `INSERT INTO stat_aliases (source, external_key, song_id, post_key, ignored, created_at) VALUES ('spotify', :key, :song, :post, :ignored, :at)`,
                { key, song, post, ignored, at: AT },
            );
        };
        expect(() => {
            alias('a', ID(1), 'r:2026-07-10', 0);
        }).toThrow();
        expect(() => {
            alias('b', null, null, 0);
        }).toThrow();
        alias('c', ID(1), null, 0);
        importRow(10, SHA('a'));
        statRow(20, 10, 'sans filet|2026-07-10', null);
        database.run('UPDATE stat_rows SET song_id = :song', { song: ID(1) });
        database.run('DELETE FROM songs WHERE id = :id', { id: ID(1) });
        expect(database.all('SELECT * FROM stat_aliases')).toEqual([]);
        expect(database.get('SELECT song_id FROM stat_rows')).toEqual({ song_id: null });
        database.run('DELETE FROM stat_imports');
        expect(database.all('SELECT * FROM stat_rows')).toEqual([]);
    });
});
