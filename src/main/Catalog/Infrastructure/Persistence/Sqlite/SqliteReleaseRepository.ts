import { Release, type ReleaseData } from '../../../Domain/Release';
import { ReleaseGenres } from '../../../Domain/ReleaseGenres';
import type { ReleaseRepository } from '../../../Domain/ReleaseRepository';
import { RELEASE_TONES } from '../../../Domain/ReleaseTone';
import { RELEASE_TYPES } from '../../../Domain/ReleaseType';
import type { Track } from '../../../Domain/Track';
import { Upc } from '../../../Domain/Upc';
import { NotFound, NotFoundSubject } from '../../../../Shared/Domain/Exception/NotFound';
import type { Id } from '../../../../Shared/Domain/Id';
import { Instant } from '../../../../Shared/Domain/Instant';
import type { ReleaseRow, TrackRow } from '../../../../Shared/Infrastructure/Persistence/Sqlite/Rows';
import { RowValues } from '../../../../Shared/Infrastructure/Persistence/Sqlite/RowValues';
import type { SqliteDatabase, SqlParams } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

const RELEASE_SELECT = `SELECT releases.id, releases.title, releases.type, releases.release_on, releases.parent_id, releases.tone, releases.upc,
    releases.cover_link_id, releases.notes, releases.celebrated_at, releases.created_at, releases.updated_at,
    releases.genre, releases.subgenre FROM releases`;
const TRACK_SELECT = 'SELECT release_id, song_id, position, added_at FROM tracks';
const ORDER = 'ORDER BY releases.release_on IS NULL, releases.release_on, releases.created_at, releases.id';

const trackOf = (row: TrackRow): Track => ({
    songId: row.song_id as Id<'Song'>,
    position: row.position,
    addedAt: Instant.of(row.added_at),
});

function releaseOf(row: ReleaseRow, tracks: readonly TrackRow[]): Release {
    return Release.restore({
        id: row.id as Id<'Release'>,
        title: row.title,
        type: RowValues.oneOf(row.type, RELEASE_TYPES, 'release type'),
        releaseOn: RowValues.dayOrNull(row.release_on),
        parentId: row.parent_id as Id<'Release'> | null,
        tone: RowValues.oneOf(row.tone, RELEASE_TONES, 'release tone'),
        upc: row.upc === null ? null : Upc.of(row.upc),
        coverLinkId: row.cover_link_id as Id<'FileLink'> | null,
        notes: row.notes,
        genres: ReleaseGenres.restore(row.genre, row.subgenre),
        celebratedAt: RowValues.instantOrNull(row.celebrated_at),
        createdAt: Instant.of(row.created_at),
        updatedAt: Instant.of(row.updated_at),
        tracks: tracks.map(trackOf),
    });
}

function releaseParams(release: ReleaseData): SqlParams {
    return {
        id: release.id,
        title: release.title,
        type: release.type,
        releaseOn: release.releaseOn?.toString() ?? null,
        parentId: release.parentId,
        tone: release.tone,
        upc: release.upc?.toString() ?? null,
        coverLinkId: release.coverLinkId,
        notes: release.notes,
        genre: release.genres.primary,
        subgenre: release.genres.secondary,
        celebratedAt: release.celebratedAt?.toString() ?? null,
        createdAt: release.createdAt.toString(),
        updatedAt: release.updatedAt.toString(),
    };
}

export class SqliteReleaseRepository implements ReleaseRepository {
    constructor(private readonly database: SqliteDatabase) {}

    add(release: Release): void {
        const data = release.toState();
        this.database.run(
            `INSERT INTO releases (id, title, type, release_on, parent_id, tone, upc, cover_link_id, notes, celebrated_at, created_at, updated_at,
                genre, subgenre)
                VALUES (:id, :title, :type, :releaseOn, :parentId, :tone, :upc, :coverLinkId, :notes, :celebratedAt, :createdAt, :updatedAt,
                :genre, :subgenre)`,
            releaseParams(data),
        );
        this.writeTracks(data);
    }

    save(release: Release): void {
        const data = release.toState();
        const changed = this.database.run(
            `UPDATE releases SET title = :title, type = :type, release_on = :releaseOn, parent_id = :parentId, tone = :tone, upc = :upc,
                cover_link_id = :coverLinkId, notes = :notes, celebrated_at = :celebratedAt, created_at = :createdAt, updated_at = :updatedAt,
                genre = :genre, subgenre = :subgenre WHERE id = :id`,
            releaseParams(data),
        );
        if (changed === 0) {
            throw new NotFound(NotFoundSubject.Release, data.id);
        }
        this.database.run('DELETE FROM tracks WHERE release_id = :release AND song_id NOT IN (SELECT value FROM json_each(:songs))', {
            release: data.id,
            songs: JSON.stringify(data.tracks.map((track) => track.songId)),
        });
        this.writeTracks(data);
    }

    remove(release: Release): void {
        this.database.run('DELETE FROM releases WHERE id = :id', { id: release.id() });
    }

    get(id: Id<'Release'>): Release {
        const row = this.database.get<ReleaseRow>(`${RELEASE_SELECT} WHERE releases.id = :id`, { id });
        if (row === undefined) {
            throw new NotFound(NotFoundSubject.Release, id);
        }
        return releaseOf(row, this.database.all<TrackRow>(`${TRACK_SELECT} WHERE release_id = :id ORDER BY position`, { id }));
    }

    all(): Release[] {
        return this.load(this.database.all<ReleaseRow>(`${RELEASE_SELECT} ${ORDER}`));
    }

    childrenOf(parentId: Id<'Release'>): Release[] {
        return this.load(
            this.database.all<ReleaseRow>(`${RELEASE_SELECT} WHERE releases.parent_id = :parent ${ORDER}`, { parent: parentId }),
        );
    }

    containing(songId: Id<'Song'>): Release[] {
        return this.load(
            this.database.all<ReleaseRow>(
                `${RELEASE_SELECT} WHERE releases.id IN (SELECT release_id FROM tracks WHERE song_id = :song) ${ORDER}`,
                { song: songId },
            ),
        );
    }

    byUpc(upc: Upc): Release | null {
        const row = this.database.get<{ id: string }>('SELECT id FROM releases WHERE upc = :upc', { upc: upc.toString() });
        return row === undefined ? null : this.get(row.id as Id<'Release'>);
    }

    count(): number {
        return this.database.get<{ count: number }>('SELECT count(*) AS count FROM releases')?.count ?? 0;
    }

    private load(rows: readonly ReleaseRow[]): Release[] {
        if (rows.length === 0) {
            return [];
        }
        const tracks = new Map<string, TrackRow[]>();
        const trackRows = this.database.all<TrackRow>(
            `${TRACK_SELECT} WHERE release_id IN (SELECT value FROM json_each(:ids)) ORDER BY release_id, position`,
            { ids: JSON.stringify(rows.map((row) => row.id)) },
        );
        for (const track of trackRows) {
            tracks.set(track.release_id, [...(tracks.get(track.release_id) ?? []), track]);
        }
        return rows.map((row) => releaseOf(row, tracks.get(row.id) ?? []));
    }

    private writeTracks(release: ReleaseData): void {
        for (const track of release.tracks) {
            this.database.run(
                `INSERT INTO tracks (release_id, song_id, position, added_at) VALUES (:release, :song, :position, :addedAt)
                    ON CONFLICT (release_id, song_id) DO UPDATE SET position = excluded.position, added_at = excluded.added_at`,
                { release: release.id, song: track.songId, position: track.position, addedAt: track.addedAt.toString() },
            );
        }
    }
}
