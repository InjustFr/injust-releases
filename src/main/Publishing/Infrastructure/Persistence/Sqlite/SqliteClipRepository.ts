import { Clip } from '../../../Domain/Clip';
import type { ClipRepository } from '../../../Domain/ClipRepository';
import { PostKey } from '../../../Domain/PostKey';
import { POST_KINDS } from '../../../Domain/PostKind';
import type { Id } from '../../../../Shared/Domain/Id';
import { Instant } from '../../../../Shared/Domain/Instant';
import type { ClipRow } from '../../../../Shared/Infrastructure/Persistence/Sqlite/Rows';
import { RowValues } from '../../../../Shared/Infrastructure/Persistence/Sqlite/RowValues';
import type { SqliteDatabase } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

const CLIP_SELECT = 'SELECT link_id, song_id, kind, post_key, used_on, created_at, updated_at FROM clips';

const clipOf = (row: ClipRow): Clip =>
    Clip.restore({
        linkId: row.link_id as Id<'FileLink'>,
        songId: row.song_id as Id<'Song'> | null,
        kind: row.kind === null ? null : RowValues.oneOf(row.kind, POST_KINDS, 'post kind'),
        postKey: row.post_key === null ? null : PostKey.parse(row.post_key),
        usedOn: RowValues.dayOrNull(row.used_on),
        createdAt: Instant.of(row.created_at),
        updatedAt: Instant.of(row.updated_at),
    });

export class SqliteClipRepository implements ClipRepository {
    constructor(private readonly database: SqliteDatabase) {}

    of(linkId: Id<'FileLink'>, now: Instant): Clip {
        const row = this.database.get<ClipRow>(`${CLIP_SELECT} WHERE link_id = :linkId`, { linkId });
        return row === undefined ? Clip.blank(linkId, now) : clipOf(row);
    }

    save(clip: Clip): void {
        const data = clip.toState();
        if (clip.isEmpty()) {
            this.database.run('DELETE FROM clips WHERE link_id = :linkId', { linkId: data.linkId });
            return;
        }
        this.database.run(
            `INSERT INTO clips (link_id, song_id, kind, post_key, used_on, created_at, updated_at)
                VALUES (:linkId, :songId, :kind, :postKey, :usedOn, :createdAt, :updatedAt)
                ON CONFLICT (link_id) DO UPDATE SET song_id = excluded.song_id, kind = excluded.kind, post_key = excluded.post_key,
                    used_on = excluded.used_on, updated_at = excluded.updated_at`,
            {
                linkId: data.linkId,
                songId: data.songId,
                kind: data.kind,
                postKey: data.postKey?.toString() ?? null,
                usedOn: data.usedOn?.toString() ?? null,
                createdAt: data.createdAt.toString(),
                updatedAt: data.updatedAt.toString(),
            },
        );
    }

    byPostKey(key: PostKey): Clip[] {
        return this.database.all<ClipRow>(`${CLIP_SELECT} WHERE post_key = :key ORDER BY link_id`, { key: key.toString() }).map(clipOf);
    }

    releasePicks(key: PostKey, now: Instant): Id<'FileLink'>[] {
        const clips = this.byPostKey(key);
        for (const clip of clips) {
            clip.unpick(now);
            this.save(clip);
        }
        return clips.map((clip) => clip.linkId());
    }

    all(): Clip[] {
        return this.database.all<ClipRow>(`${CLIP_SELECT} ORDER BY link_id`).map(clipOf);
    }
}
