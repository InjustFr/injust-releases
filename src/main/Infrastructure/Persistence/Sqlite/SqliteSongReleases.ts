import type { ReleaseType, Tone } from '../../../../contract/views';
import type { ReleaseOfSong, SongReleases } from '../../../Application/Studio/SongReleases';
import { Day } from '../../../Domain/Shared/Day';
import type { Id } from '../../../Domain/Shared/Id';
import type { SongReleaseRow } from './Rows';
import type { SqliteDatabase } from './SqliteDatabase';

const SELECT = `SELECT tracks.song_id, releases.id, releases.title, releases.type, releases.tone, releases.release_on
    FROM tracks JOIN releases ON releases.id = tracks.release_id`;
const ORDER = 'ORDER BY releases.release_on IS NULL, releases.release_on, releases.created_at, releases.id';

const releaseOf = (row: SongReleaseRow): ReleaseOfSong => ({
    id: row.id,
    title: row.title,
    type: row.type as ReleaseType,
    tone: row.tone as Tone,
    releaseOn: row.release_on === null ? null : Day.of(row.release_on),
});

export class SqliteSongReleases implements SongReleases {
    constructor(private readonly database: SqliteDatabase) {}

    of(songId: Id<'Song'>): ReleaseOfSong[] {
        return this.database.all<SongReleaseRow>(`${SELECT} WHERE tracks.song_id = :song ${ORDER}`, { song: songId }).map(releaseOf);
    }

    bySong(): ReadonlyMap<string, ReleaseOfSong[]> {
        const releases = new Map<string, ReleaseOfSong[]>();
        for (const row of this.database.all<SongReleaseRow>(`${SELECT} ${ORDER}`)) {
            releases.set(row.song_id, [...(releases.get(row.song_id) ?? []), releaseOf(row)]);
        }
        return releases;
    }
}
