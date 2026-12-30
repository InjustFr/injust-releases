import { Post } from '../../../Domain/Post';
import { PostKey } from '../../../Domain/PostKey';
import { POST_KINDS } from '../../../Domain/PostKind';
import type { PostRepository } from '../../../Domain/PostRepository';
import { Day } from '../../../../Shared/Domain/Day';
import { NotFound, NotFoundSubject } from '../../../../Shared/Domain/Exception/NotFound';
import type { Id } from '../../../../Shared/Domain/Id';
import { Instant } from '../../../../Shared/Domain/Instant';
import type { PostRow } from '../../../../Shared/Infrastructure/Persistence/Sqlite/Rows';
import { RowValues } from '../../../../Shared/Infrastructure/Persistence/Sqlite/RowValues';
import type { SqliteDatabase } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

const POST_SELECT =
    'SELECT id, slot, day, blank, song_id, kind, title, notes, status, completed_at, shot_at, cut_at, shoot_id, series_id, episode_from, covers_day, created_at, updated_at FROM posts';

const postOf = (row: PostRow): Post =>
    Post.restore({
        id: row.id as Id<'Post'>,
        slot: row.slot === null ? null : PostKey.parse(row.slot),
        day: Day.of(row.day),
        blank: row.blank === 1,
        songId: row.song_id as Id<'Song'> | null,
        kind: row.kind === null ? null : RowValues.oneOf(row.kind, POST_KINDS, 'post kind'),
        title: row.title,
        notes: row.notes,
        status: RowValues.workStatus(row.status),
        completedAt: RowValues.instantOrNull(row.completed_at),
        shotAt: RowValues.instantOrNull(row.shot_at),
        cutAt: RowValues.instantOrNull(row.cut_at),
        shootId: row.shoot_id as Id<'Shoot'> | null,
        seriesId: row.series_id as Id<'Series'> | null,
        episodeFrom: row.episode_from === null ? null : Day.of(row.episode_from),
        coversDay: row.covers_day === null ? null : Day.of(row.covers_day),
        createdAt: Instant.of(row.created_at),
        updatedAt: Instant.of(row.updated_at),
    });

export class SqlitePostRepository implements PostRepository {
    constructor(private readonly database: SqliteDatabase) {}

    get(id: Id<'Post'>): Post {
        const row = this.database.get<PostRow>(`${POST_SELECT} WHERE id = :id`, { id });
        if (row === undefined) {
            throw new NotFound(NotFoundSubject.Post, id);
        }
        return postOf(row);
    }

    bySlot(key: PostKey): Post | null {
        const row = this.database.get<PostRow>(`${POST_SELECT} WHERE slot = :slot`, { slot: key.toString() });
        return row === undefined ? null : postOf(row);
    }

    add(post: Post): void {
        this.database.run(
            `INSERT INTO posts (id, slot, day, moved, blank, song_id, kind, title, notes, status, completed_at, shot_at, cut_at, shoot_id, series_id, episode_from, covers_day,
                created_at, updated_at)
                VALUES (:id, :slot, :day, 0, :blank, :songId, :kind, :title, :notes, :status, :completedAt, :shotAt, :cutAt, :shootId, :seriesId, :episodeFrom, :coversDay,
                :createdAt, :updatedAt)`,
            this.params(post),
        );
    }

    save(post: Post): void {
        this.database.run(
            `UPDATE posts SET slot = :slot, day = :day, blank = :blank, song_id = :songId, kind = :kind, title = :title, notes = :notes,
                status = :status, completed_at = :completedAt, shot_at = :shotAt, cut_at = :cutAt, shoot_id = :shootId,
                series_id = :seriesId, episode_from = :episodeFrom, covers_day = :coversDay, created_at = :createdAt, updated_at = :updatedAt
                WHERE id = :id`,
            this.params(post),
        );
    }

    remove(id: Id<'Post'>): void {
        this.database.run('DELETE FROM posts WHERE id = :id', { id });
    }

    all(): Post[] {
        return this.database.all<PostRow>(`${POST_SELECT} ORDER BY day, created_at, id`).map(postOf);
    }

    matchedKeys(): ReadonlySet<string> {
        const rows = this.database.all<{ post_key: string }>('SELECT post_key FROM stat_rows WHERE post_key IS NOT NULL');
        return new Set(rows.map((row) => row.post_key));
    }

    private params(post: Post): Record<string, string | number | null> {
        const data = post.toState();
        return {
            id: data.id,
            slot: data.slot?.toString() ?? null,
            day: data.day.toString(),
            blank: data.blank ? 1 : 0,
            songId: data.songId,
            kind: data.kind,
            title: data.title,
            notes: data.notes,
            status: data.status,
            completedAt: data.completedAt?.toString() ?? null,
            shotAt: data.shotAt?.toString() ?? null,
            cutAt: data.cutAt?.toString() ?? null,
            shootId: data.shootId,
            seriesId: data.seriesId,
            episodeFrom: data.episodeFrom?.toString() ?? null,
            coversDay: data.coversDay?.toString() ?? null,
            createdAt: data.createdAt.toString(),
            updatedAt: data.updatedAt.toString(),
        };
    }
}
