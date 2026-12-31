import { Shoot } from '../../../Domain/Shoot';
import type { ShootRepository } from '../../../Domain/ShootRepository';
import { Day } from '../../../../Shared/Domain/Day';
import { NotFound, NotFoundSubject } from '../../../../Shared/Domain/Exception/NotFound';
import type { Id } from '../../../../Shared/Domain/Id';
import { Instant } from '../../../../Shared/Domain/Instant';
import type { ShootRow } from '../../../../Shared/Infrastructure/Persistence/Sqlite/Rows';
import type { SqliteDatabase } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

const SHOOT_SELECT = 'SELECT id, day, series_id, created_at FROM shoots';

const shootOf = (row: ShootRow): Shoot =>
    Shoot.restore({
        id: row.id as Id<'Shoot'>,
        day: Day.of(row.day),
        seriesId: row.series_id as Id<'Series'> | null,
        createdAt: Instant.of(row.created_at),
    });

export class SqliteShootRepository implements ShootRepository {
    constructor(private readonly database: SqliteDatabase) {}

    get(id: Id<'Shoot'>): Shoot {
        const row = this.database.get<ShootRow>(`${SHOOT_SELECT} WHERE id = :id`, { id });
        if (row === undefined) {
            throw new NotFound(NotFoundSubject.Shoot, id);
        }
        return shootOf(row);
    }

    add(shoot: Shoot): void {
        const data = shoot.toState();
        this.database.run('INSERT INTO shoots (id, day, series_id, created_at) VALUES (:id, :day, :seriesId, :createdAt)', {
            id: data.id,
            day: data.day.toString(),
            seriesId: data.seriesId,
            createdAt: data.createdAt.toString(),
        });
    }

    removeUnused(): void {
        this.database.run(
            `DELETE FROM shoots WHERE NOT EXISTS (SELECT 1 FROM posts WHERE posts.shoot_id = shoots.id)
                AND NOT EXISTS (SELECT 1 FROM file_links WHERE file_links.shoot_id = shoots.id)`,
        );
    }

    all(): Shoot[] {
        return this.database.all<ShootRow>(`${SHOOT_SELECT} ORDER BY day, created_at, id`).map(shootOf);
    }
}
