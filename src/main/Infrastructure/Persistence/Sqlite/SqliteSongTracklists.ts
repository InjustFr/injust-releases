import type { SongTracklists } from '../../../Application/Studio/SongTracklists';
import type { Id } from '../../../Domain/Shared/Id';
import type { Instant } from '../../../Domain/Shared/Instant';
import type { SqliteDatabase } from './SqliteDatabase';

export class SqliteSongTracklists implements SongTracklists {
    constructor(private readonly database: SqliteDatabase) {}

    removeEverywhere(songId: Id<'Song'>, now: Instant): void {
        const tracks = this.database.all<{ release_id: string; position: number }>(
            'SELECT release_id, position FROM tracks WHERE song_id = :song',
            { song: songId },
        );
        for (const track of tracks) {
            this.database.run('DELETE FROM tracks WHERE release_id = :release AND song_id = :song', {
                release: track.release_id,
                song: songId,
            });
            this.database.run('UPDATE tracks SET position = position - 1 WHERE release_id = :release AND position > :position', {
                release: track.release_id,
                position: track.position,
            });
            this.database.run('UPDATE releases SET updated_at = :now WHERE id = :release', {
                release: track.release_id,
                now: now.toString(),
            });
        }
    }
}
