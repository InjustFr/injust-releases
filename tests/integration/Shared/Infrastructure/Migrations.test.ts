import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { StepCatalogue } from '../../../../src/main/Planning/Domain/Template/StepCatalogue';
import { DatabaseFromNewerApp } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/Exception/DatabaseFromNewerApp';
import { MigrationBrokeIntegrity } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/Exception/MigrationBrokeIntegrity';
import { MIGRATION_FILE, type Migration } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/Migration';
import { Migrator } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/Migrator';
import { LATEST_SCHEMA_VERSION, SCHEMA_MIGRATIONS } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/SchemaMigrations';
import { EXPORT_TABLES, ExportTables } from '../../../../src/main/Data/Infrastructure/Persistence/Sqlite/ExportTables';
import {
    BLANK_POSTS_SCHEMA_VERSION,
    DROP_FEATURES_SONGS_SCHEMA_VERSION,
    PUBLISHING_SCHEMA_VERSION,
    RELEASE_SHEET_SCHEMA_VERSION,
    RHYTHM_HISTORY_SCHEMA_VERSION,
    SERIES_SCHEMA_VERSION,
    SONG_OPINIONS_SCHEMA_VERSION,
    SERIES_VIDEOS_SCHEMA_VERSION,
    SHOOT_SERIES_SCHEMA_VERSION,
    SHOOTS_SCHEMA_VERSION,
    VIDEO_STEPS_SCHEMA_VERSION,
} from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/SchemaVersions';
import { PERFORMANCE_SERIES_ID } from '../../../../src/main/Publishing/Infrastructure/Persistence/Sqlite/SeriesSeed';
import { Snapshots } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/Snapshots';
import { SqliteDatabase } from '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';
import { exportFixture, loadExport } from '../../../support/ExportFixtures';
import { FrozenClock } from '../../../support/FrozenClock';
import { createTempDir, type TempDir } from '../../../support/TempDir';

const MIGRATIONS_DIR = join(import.meta.dirname, '../../../../src/main/Shared/Infrastructure/Persistence/Sqlite/migrations');

const ID = (n: number): string => `01J9ZQ3W4X5Y6Z7A8B9C0D${String(n).padStart(4, '0')}`;

const REBUILD_SONGS_AND_RELEASES: Migration = {
    version: LATEST_SCHEMA_VERSION + 1,
    name: 'rebuild songs and releases',
    sql: `
CREATE TABLE songs_new (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
    bpm REAL CHECK (bpm IS NULL OR bpm BETWEEN 20 AND 400),
    musical_key TEXT CHECK (musical_key IS NULL OR length(musical_key) <= 12),
    tuning TEXT CHECK (tuning IS NULL OR length(tuning) BETWEEN 1 AND 40),
    duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds BETWEEN 1 AND 5999),
    isrc TEXT CHECK (isrc IS NULL OR length(isrc) = 12),
    notes TEXT CHECK (notes IS NULL OR length(notes) <= 5000),
    final_master_link_id TEXT REFERENCES file_links (id) ON DELETE SET NULL,
    shelved_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    lyrics_language TEXT
) STRICT;
INSERT INTO songs_new (id, title, bpm, musical_key, tuning, duration_seconds, isrc, notes, final_master_link_id, shelved_at, created_at, updated_at)
    SELECT id, title, bpm, musical_key, tuning, duration_seconds, isrc, notes, final_master_link_id, shelved_at, created_at, updated_at FROM songs;
DROP TABLE songs;
ALTER TABLE songs_new RENAME TO songs;
CREATE UNIQUE INDEX songs_isrc ON songs (isrc) WHERE isrc IS NOT NULL;

CREATE TABLE releases_new (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
    type TEXT NOT NULL CHECK (type IN ('single', 'ep', 'album')),
    release_on TEXT CHECK (release_on IS NULL OR date(release_on) IS release_on),
    parent_id TEXT REFERENCES releases (id) ON DELETE SET NULL,
    tone TEXT NOT NULL CHECK (tone IN ('berry', 'honey', 'moss', 'fjord', 'heather', 'blossom', 'lichen', 'rust')),
    upc TEXT CHECK (upc IS NULL OR (length(upc) IN (12, 13) AND upc NOT GLOB '*[^0-9]*')),
    cover_link_id TEXT REFERENCES file_links (id) ON DELETE SET NULL,
    notes TEXT CHECK (notes IS NULL OR length(notes) <= 5000),
    celebrated_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    label TEXT,
    CHECK (parent_id IS NULL OR type = 'single'),
    CHECK (parent_id IS NULL OR parent_id <> id)
) STRICT;
INSERT INTO releases_new (id, title, type, release_on, parent_id, tone, upc, cover_link_id, notes, celebrated_at, created_at, updated_at)
    SELECT id, title, type, release_on, parent_id, tone, upc, cover_link_id, notes, celebrated_at, created_at, updated_at FROM releases;
DROP TABLE releases;
ALTER TABLE releases_new RENAME TO releases;
CREATE INDEX releases_parent ON releases (parent_id);
CREATE UNIQUE INDEX releases_upc ON releases (upc) WHERE upc IS NOT NULL;
`,
};

function populate(database: SqliteDatabase): void {
    const at = '2026-10-08T07:00:00.000Z';
    database.exec(`
INSERT INTO library_roots VALUES ('${ID(1)}', 'Music', '/Users/louis/Music/Injust', 0, '${at}');
INSERT INTO songs (id, title, created_at, updated_at) VALUES ('${ID(10)}', 'Life’s So Fucked Up', '${at}', '${at}'), ('${ID(11)}', 'She Needs Help', '${at}', '${at}');
INSERT INTO stages (id, song_id, template_key, position, status) VALUES ('${ID(20)}', '${ID(10)}', 'ideation', 0, 'done'), ('${ID(21)}', '${ID(10)}', 'mixing', 1, 'todo'), ('${ID(22)}', '${ID(11)}', 'ideation', 0, 'in_progress');
INSERT INTO releases (id, title, type, release_on, tone, created_at, updated_at) VALUES ('${ID(30)}', 'Untitled EP', 'ep', '2027-09-17', 'berry', '${at}', '${at}');
INSERT INTO releases (id, title, type, release_on, parent_id, tone, created_at, updated_at) VALUES ('${ID(31)}', 'Life’s So Fucked Up', 'single', '2027-07-30', '${ID(30)}', 'berry', '${at}', '${at}');
INSERT INTO tracks VALUES ('${ID(30)}', '${ID(10)}', 1, '${at}'), ('${ID(30)}', '${ID(11)}', 2, '${at}'), ('${ID(31)}', '${ID(10)}', 1, '${at}');
INSERT INTO plan_steps (id, release_id, template_key, phase, offset_days, moved, status, position, created_at) VALUES ('${ID(40)}', '${ID(30)}', 'mix_approved', 'production', -70, 0, 'todo', 0, '${at}');
INSERT INTO file_links (id, root_id, relative_path, is_directory, kind, release_id, added_at) VALUES ('${ID(50)}', '${ID(1)}', 'Untitled EP Release/Artwork.png', 0, 'artwork', '${ID(30)}', '${at}');
INSERT INTO file_links (id, absolute_path, is_directory, kind, song_id, added_at) VALUES ('${ID(51)}', '/Users/louis/Nextcloud/Injust/LSFU - Master02.wav', 0, 'master', '${ID(10)}', '${at}');
INSERT INTO file_links (id, root_id, relative_path, is_directory, kind, stage_id, added_at) VALUES ('${ID(52)}', '${ID(1)}', 'LSFU/Bounces/LSFU - Mix 3.wav', 0, 'mix', '${ID(21)}', '${at}');
INSERT INTO file_links (id, root_id, relative_path, is_directory, kind, plan_step_id, added_at) VALUES ('${ID(53)}', '${ID(1)}', 'notes.md', 0, 'notes', '${ID(40)}', '${at}');
UPDATE releases SET cover_link_id = '${ID(50)}' WHERE id = '${ID(30)}';
UPDATE songs SET final_master_link_id = '${ID(51)}' WHERE id = '${ID(10)}';
`);
}

const count = (database: SqliteDatabase, table: string): number =>
    database.get<{ n: number }>(`SELECT count(*) AS n FROM ${table}`)?.n ?? -1;

describe('Migrator', () => {
    let dir: TempDir;
    let clock: FrozenClock;
    let database: SqliteDatabase;
    let snapshots: Snapshots;

    beforeEach(() => {
        dir = createTempDir();
        clock = new FrozenClock();
        database = SqliteDatabase.open(dir.join('injust-releases.sqlite'));
        snapshots = new Snapshots(dir.join('snapshots'), clock);
    });

    afterEach(() => {
        database.close();
        dir.dispose();
    });

    it('migrates an empty database to the latest version and records the history', () => {
        const report = new Migrator(clock, snapshots).migrate(database, SCHEMA_MIGRATIONS);
        expect(report).toEqual({ from: 0, to: LATEST_SCHEMA_VERSION, applied: SCHEMA_MIGRATIONS.map((m) => m.version), snapshot: null });
        expect(database.all('SELECT version, name, applied_at FROM schema_migrations')).toEqual([
            { version: 1, name: 'initial schema', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 2, name: 'custom steps after new template steps', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 3, name: 'publishing', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 4, name: 'task sharing', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 5, name: 'stats', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 6, name: 'release sheet', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 7, name: 'footage', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 8, name: 'task targets', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 9, name: 'posts without kind', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 10, name: 'video steps', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 11, name: 'shoots', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 12, name: 'rhythm history', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 13, name: 'series', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 14, name: 'drop features songs', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 15, name: 'blank posts', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 16, name: 'shoot series', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 17, name: 'mossydew links', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 18, name: 'series videos', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 19, name: 'stats connections', applied_at: '2026-10-08T07:00:00.000Z' },
            { version: 20, name: 'song opinions', applied_at: '2026-10-08T07:00:00.000Z' },
        ]);
        expect(database.get('SELECT language, appearance, backup_enabled FROM preferences WHERE id = 1')).toEqual({
            language: null,
            appearance: 'system',
            backup_enabled: 0,
        });
        expect(database.all('PRAGMA foreign_key_check')).toEqual([]);
        expect(database.get<{ foreign_keys: number }>('PRAGMA foreign_keys')?.foreign_keys).toBe(1);
        expect(snapshots.list('before-migration')).toEqual([]);
    });

    it('does nothing when the database is up to date', () => {
        const migrator = new Migrator(clock, snapshots);
        migrator.migrate(database, SCHEMA_MIGRATIONS);
        expect(migrator.migrate(database, SCHEMA_MIGRATIONS).applied).toEqual([]);
    });

    it('B6 refuses a database written by a newer app before anything else', () => {
        const migrator = new Migrator(clock, snapshots);
        migrator.migrate(database, SCHEMA_MIGRATIONS);
        database.exec(
            `INSERT INTO schema_migrations VALUES (${String(LATEST_SCHEMA_VERSION + 1)}, 'from the future', '2027-01-01T00:00:00.000Z')`,
        );
        expect(() => migrator.migrate(database, SCHEMA_MIGRATIONS)).toThrow(DatabaseFromNewerApp);
        expect(snapshots.list('before-migration')).toEqual([]);
    });

    it('B6 rebuilds parent tables with foreign keys off, keeping every child row', () => {
        const migrator = new Migrator(clock, snapshots);
        migrator.migrate(database, SCHEMA_MIGRATIONS);
        populate(database);
        const before = ['stages', 'tracks', 'file_links', 'plan_steps'].map((table) => count(database, table));

        const report = migrator.migrate(database, [...SCHEMA_MIGRATIONS, REBUILD_SONGS_AND_RELEASES]);

        expect(report.applied).toEqual([LATEST_SCHEMA_VERSION + 1]);
        expect(['stages', 'tracks', 'file_links', 'plan_steps'].map((table) => count(database, table))).toEqual(before);
        expect(database.get('SELECT cover_link_id FROM releases WHERE id = :id', { id: ID(30) })).toEqual({ cover_link_id: ID(50) });
        expect(database.get('SELECT final_master_link_id FROM songs WHERE id = :id', { id: ID(10) })).toEqual({
            final_master_link_id: ID(51),
        });
        expect(database.get('SELECT parent_id FROM releases WHERE id = :id', { id: ID(31) })).toEqual({ parent_id: ID(30) });
        expect(database.all('PRAGMA foreign_key_check')).toEqual([]);
        expect(database.get<{ foreign_keys: number }>('PRAGMA foreign_keys')?.foreign_keys).toBe(1);
    });

    it('B6 takes a snapshot before migrating an existing database', () => {
        const migrator = new Migrator(clock, snapshots);
        migrator.migrate(database, SCHEMA_MIGRATIONS);
        populate(database);
        const report = migrator.migrate(database, [...SCHEMA_MIGRATIONS, REBUILD_SONGS_AND_RELEASES]);
        const from = String(LATEST_SCHEMA_VERSION);
        const to = String(LATEST_SCHEMA_VERSION + 1);
        expect(report.snapshot).toBe(dir.join('snapshots', `before-migration-${from}-${to}-20261008T070000.sqlite`));
        const copy = SqliteDatabase.open(report.snapshot ?? '');
        try {
            expect(count(copy, 'tracks')).toBe(3);
            expect(copy.get<{ version: number }>('SELECT max(version) AS version FROM schema_migrations')?.version).toBe(
                LATEST_SCHEMA_VERSION,
            );
        } finally {
            copy.close();
        }
    });

    it('B6 keeps the 5 newest snapshots per kind', () => {
        new Migrator(clock, snapshots).migrate(database, SCHEMA_MIGRATIONS);
        const taken: string[] = [];
        for (let index = 0; index < 7; index += 1) {
            clock.advance(60_000);
            taken.push(snapshots.take(database, 'before-migration', '1-2'));
        }
        clock.advance(60_000);
        const restore = snapshots.take(database, 'before-restore');
        expect(snapshots.list('before-migration')).toEqual(taken.slice(2).reverse());
        expect(snapshots.list('before-restore')).toEqual([restore]);
    });

    it('migrates up to a target version only', () => {
        const report = new Migrator(clock, snapshots).migrate(database, [...SCHEMA_MIGRATIONS, REBUILD_SONGS_AND_RELEASES], 1);
        expect(report.to).toBe(1);
        expect(Migrator.currentVersion(database)).toBe(1);
    });

    it('B6 refuses a migration that leaves dangling references, and turns foreign keys back on', () => {
        const migrator = new Migrator(clock, snapshots);
        migrator.migrate(database, SCHEMA_MIGRATIONS);
        populate(database);
        const dropSongs: Migration = { version: LATEST_SCHEMA_VERSION + 1, name: 'drop songs', sql: 'DELETE FROM songs;' };
        expect(() => migrator.migrate(database, [...SCHEMA_MIGRATIONS, dropSongs])).toThrow(MigrationBrokeIntegrity);
        expect(database.get<{ foreign_keys: number }>('PRAGMA foreign_keys')?.foreign_keys).toBe(1);
    });

    it('B6 rolls back the whole batch that broke integrity, so the next start refuses it again', () => {
        const migrator = new Migrator(clock, snapshots);
        migrator.migrate(database, SCHEMA_MIGRATIONS);
        populate(database);
        const songs = database.get<{ n: number }>('SELECT count(*) AS n FROM songs')?.n;
        const harmless: Migration = {
            version: LATEST_SCHEMA_VERSION + 1,
            name: 'add index',
            sql: 'CREATE INDEX songs_title ON songs (title);',
        };
        const dropSongs: Migration = { version: LATEST_SCHEMA_VERSION + 2, name: 'drop songs', sql: 'DELETE FROM songs;' };
        const migrations = [...SCHEMA_MIGRATIONS, harmless, dropSongs];
        expect(() => migrator.migrate(database, migrations)).toThrow(MigrationBrokeIntegrity);
        expect(Migrator.currentVersion(database)).toBe(LATEST_SCHEMA_VERSION);
        expect(database.get<{ n: number }>('SELECT count(*) AS n FROM songs')?.n).toBe(songs);
        expect(database.get("SELECT name FROM sqlite_master WHERE name = 'songs_title'")).toBeUndefined();
        expect(() => migrator.migrate(database, migrations)).toThrow(MigrationBrokeIntegrity);
        expect(database.all('PRAGMA foreign_key_check')).toEqual([]);
    });

    it('rolls back a failing migration', () => {
        const migrator = new Migrator(clock, snapshots);
        migrator.migrate(database, SCHEMA_MIGRATIONS);
        const broken: Migration = {
            version: LATEST_SCHEMA_VERSION + 1,
            name: 'broken',
            sql: 'CREATE TABLE half (id TEXT); INSERT INTO nowhere VALUES (1);',
        };
        expect(() => migrator.migrate(database, [...SCHEMA_MIGRATIONS, broken])).toThrow();
        expect(database.get("SELECT name FROM sqlite_master WHERE name = 'half'")).toBeUndefined();
        expect(Migrator.currentVersion(database)).toBe(LATEST_SCHEMA_VERSION);
    });

    it('names migration files 0001_snake_description.sql and keeps them free of comments', () => {
        const files = readdirSync(MIGRATIONS_DIR);
        expect(files.length).toBe(SCHEMA_MIGRATIONS.length);
        for (const file of files) {
            expect(file).toMatch(MIGRATION_FILE);
            const sql = readFileSync(join(MIGRATIONS_DIR, file), 'utf8');
            expect(sql).not.toMatch(/--|\/\*/);
        }
    });
});

interface StepRow {
    id: string;
    release_id: string;
    template_key: string | null;
    position: number;
}

const cataloguePosition = (key: string | null): number | undefined => StepCatalogue.entries().find((entry) => entry.key === key)?.position;

const tableRows = (database: SqliteDatabase, version: number): Record<string, Record<string, unknown>[]> =>
    Object.fromEntries(ExportTables.at(version).map((table) => [table, ExportTables.rows(database, table)]));

const PUBLISHING_DEFAULTS = {
    post_every_days: 2,
    posts_day_before: 1,
    posts_release_day: 3,
    posts_day_after: 1,
    post_platforms: 'instagram,tiktok,youtube_shorts',
};

const RELEASE_SHEET_DEFAULTS: Readonly<Record<string, Record<string, unknown>>> = {
    songs: {
        version_label: null,
        language: null,
        explicit: null,
        instrumental: 0,
        lyrics: null,
        preview_start_seconds: null,
        iswc: null,
        publisher: null,
        sacem_follow_phono: 0,
        sacem_declared_on: null,
    },
    releases: { genre: null, subgenre: null },
    preferences: { artist_name: null, label_name: null },
};

const VIDEO_STEPS_DEFAULTS: Readonly<Record<string, Record<string, unknown>>> = {
    posts: { shot_at: null, cut_at: null },
    preferences: { shoot_batch: 20 },
};

const SHOOTS_DEFAULTS: Readonly<Record<string, Record<string, unknown>>> = {
    posts: { shoot_id: null },
    file_links: { shoot_id: null },
};

const RHYTHM_HISTORY_DEFAULTS: Readonly<Record<string, Record<string, unknown>>> = {
    preferences: { post_rhythm_before: '' },
};

const BLANK_POSTS_DEFAULTS: Readonly<Record<string, Record<string, unknown>>> = {
    posts: { blank: 0 },
};

const SERIES_VIDEOS_DEFAULTS: Readonly<Record<string, Record<string, unknown>>> = {
    series: { other_videos: '' },
    posts: { episode_from: null, covers_day: null },
};

const episodeDayDefaults = (table: string, row: Record<string, unknown>): Record<string, unknown> => {
    const slot = typeof row['slot'] === 'string' ? row['slot'] : '';
    return table === 'posts' && slot.startsWith('e:') ? { episode_from: slot.slice(-10) } : {};
};

const seriesDefaults = (table: string, row: Record<string, unknown>): Record<string, unknown> => {
    if (table === 'posts') {
        const slot = typeof row['slot'] === 'string' ? row['slot'] : '';
        return { series_id: slot.startsWith('r:') || slot.startsWith('w:') ? PERFORMANCE_SERIES_ID : null };
    }
    return table === 'preferences' ? { rhythm_series_id: PERFORMANCE_SERIES_ID } : {};
};

const withoutFeaturesSongs = (row: Record<string, unknown>): Record<string, unknown> =>
    Object.fromEntries(Object.entries(row).filter(([column]) => column !== 'features_songs'));

const shootSeriesDefaults = (
    table: string,
    row: Record<string, unknown>,
    before: Record<string, Record<string, unknown>[]>,
    version: number,
): Record<string, unknown> => {
    const preferences = before['preferences']?.[0];
    if (table === 'series') {
        const rhythm = preferences?.['rhythm_series_id'] ?? PERFORMANCE_SERIES_ID;
        return { videos_per_shoot: row['id'] === rhythm ? (preferences?.['shoot_batch'] ?? 20) : 1 };
    }
    if (table !== 'shoots') {
        return {};
    }
    const series = (before['posts'] ?? [])
        .filter((post) => post['shoot_id'] === row['id'])
        .map((post) => ({ ...(version < SERIES_SCHEMA_VERSION ? seriesDefaults('posts', post) : {}), ...post })['series_id']);
    return { series_id: new Set(series).size === 1 ? series[0] : null };
};

const withDefaults = (table: string, before: Record<string, Record<string, unknown>[]>, version: number): Record<string, unknown>[] =>
    (before[table] ?? []).map((row) => ({
        ...(version < DROP_FEATURES_SONGS_SCHEMA_VERSION ? withoutFeaturesSongs(row) : row),
        ...(version < SERIES_SCHEMA_VERSION ? seriesDefaults(table, row) : {}),
        ...(version < RELEASE_SHEET_SCHEMA_VERSION ? RELEASE_SHEET_DEFAULTS[table] : {}),
        ...(version < VIDEO_STEPS_SCHEMA_VERSION ? VIDEO_STEPS_DEFAULTS[table] : {}),
        ...(version < SHOOTS_SCHEMA_VERSION ? SHOOTS_DEFAULTS[table] : {}),
        ...(version < RHYTHM_HISTORY_SCHEMA_VERSION ? RHYTHM_HISTORY_DEFAULTS[table] : {}),
        ...(version < BLANK_POSTS_SCHEMA_VERSION ? BLANK_POSTS_DEFAULTS[table] : {}),
        ...(version < SHOOT_SERIES_SCHEMA_VERSION ? shootSeriesDefaults(table, row, before, version) : {}),
        ...(version < SERIES_VIDEOS_SCHEMA_VERSION ? SERIES_VIDEOS_DEFAULTS[table] : {}),
        ...(version < SERIES_VIDEOS_SCHEMA_VERSION ? episodeDayDefaults(table, row) : {}),
        ...(version < SONG_OPINIONS_SCHEMA_VERSION && table === 'songs' ? { take: null, closeness: null } : {}),
    }));

const stepRows = (rows: Record<string, Record<string, unknown>[]>): StepRow[] => (rows['plan_steps'] ?? []) as unknown as StepRow[];

const order = (rows: readonly StepRow[]): string[] =>
    [...rows].sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : 1)).map((step) => step.id);

describe('Migrator on populated databases (B6, P10)', () => {
    let dir: TempDir;
    let clock: FrozenClock;
    let database: SqliteDatabase;

    beforeEach(() => {
        dir = createTempDir();
        clock = new FrozenClock();
        database = SqliteDatabase.open(dir.join('injust-releases.sqlite'));
    });

    afterEach(() => {
        database.close();
        dir.dispose();
    });

    it('0016 gives the rhythm’s series the setting, others 1, and a shoot the series all its videos share', () => {
        const document = exportFixture('v15.json');
        const migrator = new Migrator(clock, new Snapshots(dir.join('snapshots'), clock));
        migrator.migrate(database, SCHEMA_MIGRATIONS, document.schemaVersion);
        loadExport(database, document);
        migrator.migrate(database, SCHEMA_MIGRATIONS);
        expect(database.all('SELECT name, videos_per_shoot FROM series ORDER BY name')).toEqual([
            { name: '1 Hour / 1 Inspiration', videos_per_shoot: 1 },
            { name: 'Gear', videos_per_shoot: 1 },
            { name: 'Performance', videos_per_shoot: 12 },
            { name: 'Tease', videos_per_shoot: 1 },
        ]);
        expect(
            database.all('SELECT shoots.day, series.name FROM shoots LEFT JOIN series ON series.id = shoots.series_id ORDER BY day'),
        ).toEqual([
            { day: '2026-10-12', name: 'Performance' },
            { day: '2026-12-05', name: null },
            { day: '2026-12-07', name: null },
            { day: '2026-12-08', name: '1 Hour / 1 Inspiration' },
            { day: '2026-12-09', name: null },
        ]);
        expect(database.get('SELECT count(*) AS n FROM posts WHERE shoot_id IS NOT NULL')).toEqual({ n: 6 });
    });

    it.each([
        ['v1.json', 9],
        ['v2.json', 0],
        ['v3.json', 0],
        ['v4.json', 0],
        ['v5.json', 0],
        ['v6.json', 0],
        ['v7.json', 0],
        ['v8.json', 0],
        ['v9.json', 0],
        ['v10.json', 0],
        ['v11.json', 0],
        ['v12.json', 0],
        ['v13.json', 0],
        ['v14.json', 0],
        ['v15.json', 0],
        ['v16.json', 0],
        ['v17.json', 0],
        ['v18.json', 0],
        ['v19.json', 0],
    ])(
        'migrates %s to the latest version: every row kept, template steps at their catalogue positions, custom steps %i places up and still after them',
        (name, shift) => {
            const document = exportFixture(name);
            const migrator = new Migrator(clock, new Snapshots(dir.join('snapshots'), clock));
            migrator.migrate(database, SCHEMA_MIGRATIONS, document.schemaVersion);
            loadExport(database, document);
            const before = tableRows(database, document.schemaVersion);
            const stepsBefore = stepRows(before);
            expect(stepsBefore.filter((step) => step.template_key === null).length).toBeGreaterThanOrEqual(2);

            for (const migration of SCHEMA_MIGRATIONS.filter((candidate) => candidate.version > document.schemaVersion)) {
                migrator.migrate(database, SCHEMA_MIGRATIONS, migration.version);
                expect(database.all('PRAGMA integrity_check'), migration.name).toEqual([{ integrity_check: 'ok' }]);
                expect(database.all('PRAGMA foreign_key_check'), migration.name).toEqual([]);
                for (const step of stepRows(tableRows(database, migration.version)).filter(
                    (candidate) => candidate.template_key !== null,
                )) {
                    expect(step.position, `${migration.name} ${step.template_key ?? ''}`).toBe(cataloguePosition(step.template_key));
                }
            }

            expect(Migrator.currentVersion(database)).toBe(LATEST_SCHEMA_VERSION);
            expect(database.all('SELECT * FROM task_sharing')).toEqual([]);
            const after = tableRows(database, LATEST_SCHEMA_VERSION);
            const kept = ExportTables.at(document.schemaVersion);
            for (const table of kept.filter((candidate) => candidate !== 'plan_steps' && candidate !== 'preferences')) {
                expect(after[table], table).toEqual(withDefaults(table, before, document.schemaVersion));
            }
            for (const table of EXPORT_TABLES.filter((candidate) => !kept.includes(candidate) && candidate !== 'series')) {
                expect(after[table], table).toEqual([]);
            }
            const seeded =
                document.schemaVersion < SERIES_SCHEMA_VERSION
                    ? after['series']
                    : after['series']?.filter((row) => row['id'] === PERFORMANCE_SERIES_ID);
            expect(seeded?.map((row) => ({ ...row, created_at: null, updated_at: null }))).toEqual([
                {
                    id: PERFORMANCE_SERIES_ID,
                    name: 'Performance',
                    premise: null,
                    rules: null,
                    kind: 'performance',
                    state: 'active',
                    every_days: 7,
                    first_on: null,
                    cadence_before: '',
                    other_videos: '',
                    state_before_rhythm: null,
                    created_at: null,
                    updated_at: null,
                    videos_per_shoot:
                        after['preferences']?.[0]?.['rhythm_series_id'] === PERFORMANCE_SERIES_ID
                            ? after['preferences'][0]['shoot_batch']
                            : 1,
                },
            ]);
            expect(after['preferences']).toEqual(
                withDefaults('preferences', before, document.schemaVersion).map((row) =>
                    document.schemaVersion < PUBLISHING_SCHEMA_VERSION ? { ...row, ...PUBLISHING_DEFAULTS } : row,
                ),
            );
            const steps = stepRows(after);
            expect(steps).toHaveLength(stepsBefore.length);
            for (const step of steps) {
                const old = stepsBefore.find((candidate) => candidate.id === step.id);
                expect({ ...step, position: 0 }, step.id).toEqual({ ...old, position: 0 });
                expect(step.position, step.id).toBe(step.template_key === null ? (old?.position ?? 0) + shift : old?.position);
            }
            for (const releaseId of new Set(steps.map((step) => step.release_id))) {
                const custom = steps.filter((step) => step.release_id === releaseId && step.template_key === null);
                expect(custom.every((step) => step.position >= StepCatalogue.entries().length)).toBe(true);
                expect(order(custom)).toEqual(
                    order(stepsBefore.filter((step) => step.release_id === releaseId && step.template_key === null)),
                );
            }
        },
    );
});
