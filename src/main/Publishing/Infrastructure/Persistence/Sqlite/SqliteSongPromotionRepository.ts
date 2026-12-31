import { MARK_TYPES, type PromotionMark } from '../../../Domain/PromotionMark';
import { SongPromotion } from '../../../Domain/SongPromotion';
import type { SongPromotionRepository } from '../../../Domain/SongPromotionRepository';
import { Day } from '../../../../Shared/Domain/Day';
import type { Id } from '../../../../Shared/Domain/Id';
import { Instant } from '../../../../Shared/Domain/Instant';
import type { PromotionMarkRow } from '../../../../Shared/Infrastructure/Persistence/Sqlite/Rows';
import { RowValues } from '../../../../Shared/Infrastructure/Persistence/Sqlite/RowValues';
import type { SqliteDatabase } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

const MARK_SELECT = 'SELECT id, song_id, day, mark, created_at FROM promotion_marks';

const markOf = (row: PromotionMarkRow): PromotionMark => ({
    id: row.id as Id<'PromotionMark'>,
    day: Day.of(row.day),
    mark: RowValues.oneOf(row.mark, MARK_TYPES, 'promotion mark'),
    createdAt: Instant.of(row.created_at),
});

export class SqliteSongPromotionRepository implements SongPromotionRepository {
    constructor(private readonly database: SqliteDatabase) {}

    of(songId: Id<'Song'>): SongPromotion {
        const rows = this.database.all<PromotionMarkRow>(`${MARK_SELECT} WHERE song_id = :song ORDER BY day, id`, { song: songId });
        return SongPromotion.of(songId, rows.map(markOf));
    }

    save(promotion: SongPromotion): void {
        const { songId, marks } = promotion.toState();
        this.database.run('DELETE FROM promotion_marks WHERE song_id = :song AND id NOT IN (SELECT value FROM json_each(:ids))', {
            song: songId,
            ids: JSON.stringify(marks.map((mark) => mark.id)),
        });
        for (const mark of marks) {
            this.database.run(
                `INSERT INTO promotion_marks (id, song_id, day, mark, created_at) VALUES (:id, :song, :day, :mark, :createdAt)
                    ON CONFLICT (id) DO NOTHING`,
                { id: mark.id, song: songId, day: mark.day.toString(), mark: mark.mark, createdAt: mark.createdAt.toString() },
            );
        }
    }

    all(): SongPromotion[] {
        const marks = new Map<string, PromotionMark[]>();
        for (const row of this.database.all<PromotionMarkRow>(`${MARK_SELECT} ORDER BY song_id, day, id`)) {
            marks.set(row.song_id, [...(marks.get(row.song_id) ?? []), markOf(row)]);
        }
        return [...marks].map(([songId, list]) => SongPromotion.of(songId as Id<'Song'>, list));
    }
}
