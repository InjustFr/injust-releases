import type { MossyDewLink, MossyDewLinkRepository } from '../../../Domain/MossyDewLink';
import type { MossyDewLinkRow } from '../../../../Shared/Infrastructure/Persistence/Sqlite/Rows';
import type { SqliteDatabase } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

const SELECT = 'SELECT item, task_id, revision, done, pending FROM mossydew_links';

const linkOf = (row: MossyDewLinkRow): MossyDewLink => ({
    item: row.item,
    taskId: row.task_id,
    revision: row.revision,
    done: row.done === 1,
    pending: row.pending,
});

export class SqliteMossyDewLinkRepository implements MossyDewLinkRepository {
    constructor(private readonly database: SqliteDatabase) {}

    all(): MossyDewLink[] {
        return this.database.all<MossyDewLinkRow>(`${SELECT} ORDER BY item`).map(linkOf);
    }

    byItem(item: string): MossyDewLink | null {
        const row = this.database.get<MossyDewLinkRow>(`${SELECT} WHERE item = :item`, { item });
        return row === undefined ? null : linkOf(row);
    }

    byTask(taskId: string): MossyDewLink | null {
        const row = this.database.get<MossyDewLinkRow>(`${SELECT} WHERE task_id = :taskId`, { taskId });
        return row === undefined ? null : linkOf(row);
    }

    save(link: MossyDewLink): void {
        this.write(
            `INSERT OR REPLACE INTO mossydew_links (item, task_id, revision, done, pending)
                VALUES (:item, :taskId, :revision, :done, :pending)`,
            { ...link, done: link.done ? 1 : 0 },
        );
    }

    remove(item: string): void {
        this.write('DELETE FROM mossydew_links WHERE item = :item', { item });
    }

    clear(): void {
        this.write('DELETE FROM mossydew_links', {});
    }

    private write(sql: string, params: Record<string, string | number | null>): void {
        if (!this.database.isTransaction()) {
            throw new Error('MossyDew links are written inside a transaction.');
        }
        this.database.run(sql, params);
    }
}
