import { Instant } from '../../../../Shared/Domain/Instant';
import { RowValues } from '../../../../Shared/Infrastructure/Persistence/Sqlite/RowValues';
import type { SqliteDatabase } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';
import { StatsConnection } from '../../../Domain/StatsConnection';
import type { StatsConnectionRepository } from '../../../Domain/StatsConnectionRepository';
import { STATS_FAILURES } from '../../../Domain/StatsFailure';
import { STAT_SOURCES, type StatSource } from '../../../Domain/StatSource';

interface ConnectionRow {
    platform: string;
    connection_id: string;
    sealed_token: string;
    saved_at: string;
    ends_at: string | null;
    last_good_at: string | null;
    last_error: string | null;
    refused: number;
    reels: number | null;
}

const instantOrNull = (value: string | null): Instant | null => (value === null ? null : Instant.of(value));

export class SqliteStatsConnectionRepository implements StatsConnectionRepository {
    constructor(private readonly database: SqliteDatabase) {}

    find(platform: StatSource): StatsConnection | null {
        const row = this.database.get<ConnectionRow>('SELECT * FROM stats_connections WHERE platform = :platform', { platform });
        return row === undefined
            ? null
            : StatsConnection.restore({
                  platform: RowValues.oneOf(row.platform, STAT_SOURCES, 'stats source'),
                  connectionId: row.connection_id,
                  sealedToken: row.sealed_token,
                  savedAt: Instant.of(row.saved_at),
                  endsAt: instantOrNull(row.ends_at),
                  lastGoodAt: instantOrNull(row.last_good_at),
                  lastError: row.last_error === null ? null : RowValues.oneOf(row.last_error, STATS_FAILURES, 'stats failure'),
                  refused: row.refused === 1,
                  reels: row.reels,
              });
    }

    save(connection: StatsConnection): void {
        const state = connection.toState();
        this.database.run(
            `INSERT OR REPLACE INTO stats_connections
                (platform, connection_id, sealed_token, saved_at, ends_at, last_good_at, last_error, refused, reels)
                VALUES (:platform, :connectionId, :sealedToken, :savedAt, :endsAt, :lastGoodAt, :lastError, :refused, :reels)`,
            {
                platform: state.platform,
                connectionId: state.connectionId,
                sealedToken: state.sealedToken,
                savedAt: state.savedAt.toString(),
                endsAt: state.endsAt?.toString() ?? null,
                lastGoodAt: state.lastGoodAt?.toString() ?? null,
                lastError: state.lastError,
                refused: state.refused ? 1 : 0,
                reels: state.reels,
            },
        );
    }

    remove(platform: StatSource): void {
        this.database.run('DELETE FROM stats_connections WHERE platform = :platform', { platform });
    }
}
