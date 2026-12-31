import type { StatsReader } from '../../../Application/StatsReader';
import { Day } from '../../../../Shared/Domain/Day';
import { NotFound, NotFoundSubject } from '../../../../Shared/Domain/Exception/NotFound';
import type { Id } from '../../../../Shared/Domain/Id';
import { Instant } from '../../../../Shared/Domain/Instant';
import { Metrics } from '../../../Domain/Metrics';
import type { StatAlias, StatAliasTarget } from '../../../Domain/StatAlias';
import { STAT_FORMATS } from '../../../Domain/StatFormat';
import { STAT_GRAINS } from '../../../Domain/StatGrain';
import type { StatImport } from '../../../Domain/StatImport';
import { STAT_MATCHES, type StatMatch } from '../../../Domain/StatMatch';
import { STAT_PERIODS } from '../../../Domain/StatPeriod';
import { StatRow, type StatRowData } from '../../../Domain/StatRow';
import type { StatImportSummary, StatsRepository } from '../../../Domain/StatsRepository';
import type { StatSnapshot } from '../../../Domain/StatSnapshot';
import { STAT_SOURCES, type StatSource } from '../../../Domain/StatSource';
import { RowValues } from '../../../../Shared/Infrastructure/Persistence/Sqlite/RowValues';
import type { SqliteDatabase } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

interface StatImportRow {
    id: string;
    format: string;
    file_name: string;
    entry_name: string | null;
    sha256: string;
    as_of: string;
    period: string | null;
    song_id: string | null;
    row_count: number;
    imported_at: string;
}

interface StatRowRow {
    id: string;
    import_id: string;
    source: string;
    grain: string;
    external_key: string;
    day: string | null;
    published_at: string | null;
    label: string | null;
    is_video: number;
    song_id: string | null;
    post_key: string | null;
    match: string;
    metrics: string;
}

interface StatSnapshotRow extends StatRowRow {
    format: string;
    as_of: string;
    period: string | null;
    imported_at: string;
}

interface StatAliasRow {
    source: string;
    external_key: string;
    song_id: string | null;
    post_key: string | null;
    ignored: number;
    created_at: string;
}

const ROW_COLUMNS =
    'r.id, r.import_id, r.source, r.grain, r.external_key, r.day, r.published_at, r.label, r.is_video, r.song_id, r.post_key, r.match, r.metrics';
const ROW_SELECT = `SELECT ${ROW_COLUMNS} FROM stat_rows r`;
const IMPORT_SELECT = 'SELECT id, format, file_name, entry_name, sha256, as_of, period, song_id, row_count, imported_at FROM stat_imports';
const ALIAS_SELECT = 'SELECT source, external_key, song_id, post_key, ignored, created_at FROM stat_aliases';

const rowData = (row: StatRowRow): StatRowData => ({
    id: row.id as Id<'StatRow'>,
    importId: row.import_id as Id<'StatImport'>,
    source: RowValues.oneOf(row.source, STAT_SOURCES, 'stats source'),
    grain: RowValues.oneOf(row.grain, STAT_GRAINS, 'stats grain'),
    externalKey: row.external_key,
    day: RowValues.dayOrNull(row.day),
    publishedAt: row.published_at,
    label: row.label,
    isVideo: row.is_video === 1,
    songId: row.song_id as Id<'Song'> | null,
    postKey: row.post_key,
    match: RowValues.oneOf(row.match, STAT_MATCHES, 'stats match'),
    metrics: Metrics.fromJson(row.metrics),
});

const summaryOf = (row: StatImportRow): StatImportSummary => ({
    id: row.id as Id<'StatImport'>,
    format: RowValues.oneOf(row.format, STAT_FORMATS, 'stats format'),
    fileName: row.file_name,
    entryName: row.entry_name,
    sha256: row.sha256,
    asOf: Day.of(row.as_of),
    period: row.period === null ? null : RowValues.oneOf(row.period, STAT_PERIODS, 'stats period'),
    songId: row.song_id as Id<'Song'> | null,
    rowCount: row.row_count,
    importedAt: Instant.of(row.imported_at),
});

const targetOf = (row: StatAliasRow): StatAliasTarget => {
    if (row.ignored === 1) {
        return { type: 'ignore' };
    }
    if (row.song_id !== null) {
        return { type: 'song', songId: row.song_id as Id<'Song'> };
    }
    return { type: 'post', key: row.post_key ?? '' };
};

const aliasOf = (row: StatAliasRow): StatAlias => ({
    source: RowValues.oneOf(row.source, STAT_SOURCES, 'stats source'),
    externalKey: row.external_key,
    target: targetOf(row),
    createdAt: Instant.of(row.created_at),
});

export class SqliteStatsRepository implements StatsRepository, StatsReader {
    constructor(private readonly database: SqliteDatabase) {}

    imports(): StatImportSummary[] {
        return this.database.all<StatImportRow>(`${IMPORT_SELECT} ORDER BY imported_at, id`).map(summaryOf);
    }

    snapshots(): StatSnapshot[] {
        return this.database
            .all<StatSnapshotRow>(
                `SELECT ${ROW_COLUMNS}, i.format, i.as_of, i.period, i.imported_at FROM stat_rows r JOIN stat_imports i ON i.id = r.import_id ORDER BY r.import_id, r.id`,
            )
            .map((row) => ({
                ...rowData(row),
                format: RowValues.oneOf(row.format, STAT_FORMATS, 'stats format'),
                asOf: Day.of(row.as_of),
                period: row.period === null ? null : RowValues.oneOf(row.period, STAT_PERIODS, 'stats period'),
                importedAt: Instant.of(row.imported_at),
            }));
    }

    aliases(): StatAlias[] {
        return this.database.all<StatAliasRow>(`${ALIAS_SELECT} ORDER BY source, external_key`).map(aliasOf);
    }

    add(statImport: StatImport): void {
        const data = statImport.toState();
        const rows = statImport.rows();
        this.database.run(
            `INSERT INTO stat_imports (id, format, file_name, entry_name, sha256, as_of, period, song_id, row_count, imported_at)
                VALUES (:id, :format, :fileName, :entryName, :sha256, :asOf, :period, :songId, :rowCount, :importedAt)`,
            {
                id: data.id,
                format: data.format,
                fileName: data.fileName,
                entryName: data.entryName,
                sha256: data.sha256,
                asOf: data.asOf.toString(),
                period: data.period,
                songId: data.songId,
                rowCount: rows.length,
                importedAt: data.importedAt.toString(),
            },
        );
        for (const row of rows) {
            const state = row.toState();
            this.database.run(
                `INSERT INTO stat_rows (id, import_id, source, grain, external_key, day, published_at, label, is_video, song_id, post_key, match, metrics)
                    VALUES (:id, :importId, :source, :grain, :externalKey, :day, :publishedAt, :label, :isVideo, :songId, :postKey, :match, :metrics)`,
                {
                    id: state.id,
                    importId: state.importId,
                    source: state.source,
                    grain: state.grain,
                    externalKey: state.externalKey,
                    day: state.day?.toString() ?? null,
                    publishedAt: state.publishedAt,
                    label: state.label,
                    isVideo: state.isVideo ? 1 : 0,
                    songId: state.songId,
                    postKey: state.postKey,
                    match: state.match,
                    metrics: state.metrics.toJson(),
                },
            );
        }
    }

    removeImports(ids: readonly Id<'StatImport'>[]): void {
        this.database.run('DELETE FROM stat_imports WHERE id IN (SELECT value FROM json_each(:ids))', { ids: JSON.stringify(ids) });
    }

    hasImport(id: Id<'StatImport'>): boolean {
        return this.database.get<{ id: string }>('SELECT id FROM stat_imports WHERE id = :id', { id }) !== undefined;
    }

    row(id: Id<'StatRow'>): StatRow {
        const row = this.database.get<StatRowRow>(`${ROW_SELECT} WHERE r.id = :id`, { id });
        if (row === undefined) {
            throw new NotFound(NotFoundSubject.StatRow, id);
        }
        return StatRow.restore(rowData(row));
    }

    rowsWithKey(source: StatSource, externalKey: string): StatRow[] {
        return this.database
            .all<StatRowRow>(`${ROW_SELECT} WHERE r.source = :source AND r.external_key = :key ORDER BY r.import_id, r.id`, {
                source,
                key: externalKey,
            })
            .map((row) => StatRow.restore(rowData(row)));
    }

    rowsMatched(match: StatMatch): StatRow[] {
        return this.database
            .all<StatRowRow>(`${ROW_SELECT} WHERE r.match = :match ORDER BY r.import_id, r.id`, { match })
            .map((row) => StatRow.restore(rowData(row)));
    }

    rowsWithPost(source: StatSource, postKey: string): StatRow[] {
        return this.database
            .all<StatRowRow>(`${ROW_SELECT} WHERE r.source = :source AND r.post_key = :key ORDER BY r.import_id, r.id`, {
                source,
                key: postKey,
            })
            .map((row) => StatRow.restore(rowData(row)));
    }

    saveRow(row: StatRow): void {
        const state = row.toState();
        this.database.run('UPDATE stat_rows SET song_id = :songId, post_key = :postKey, match = :match WHERE id = :id', {
            id: state.id,
            songId: state.songId,
            postKey: state.postKey,
            match: state.match,
        });
    }

    alias(source: StatSource, externalKey: string): StatAlias | null {
        const row = this.database.get<StatAliasRow>(`${ALIAS_SELECT} WHERE source = :source AND external_key = :key`, {
            source,
            key: externalKey,
        });
        return row === undefined ? null : aliasOf(row);
    }

    saveAlias(alias: StatAlias): void {
        const { target } = alias;
        this.database.run(
            `INSERT INTO stat_aliases (source, external_key, song_id, post_key, ignored, created_at)
                VALUES (:source, :key, :songId, :postKey, :ignored, :createdAt)
                ON CONFLICT (source, external_key) DO UPDATE SET song_id = excluded.song_id, post_key = excluded.post_key,
                    ignored = excluded.ignored, created_at = excluded.created_at`,
            {
                source: alias.source,
                key: alias.externalKey,
                songId: target.type === 'song' ? target.songId : null,
                postKey: target.type === 'post' ? target.key : null,
                ignored: target.type === 'ignore' ? 1 : 0,
                createdAt: alias.createdAt.toString(),
            },
        );
    }

    removeAlias(source: StatSource, externalKey: string): void {
        this.database.run('DELETE FROM stat_aliases WHERE source = :source AND external_key = :key', { source, key: externalKey });
    }
}
