import type { TaskRefusal } from '../../../Domain/TaskSharing';
import { TaskSharing } from '../../../Domain/TaskSharing';
import type { TaskSharingRepository } from '../../../Domain/TaskSharingRepository';
import { TASK_TARGETS, TaskTarget } from '../../../Domain/TaskTarget';
import type { TaskSharingRow } from '../../../../Shared/Infrastructure/Persistence/Sqlite/Rows';
import { RowValues } from '../../../../Shared/Infrastructure/Persistence/Sqlite/RowValues';
import type { SqliteDatabase } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

export const TASK_SHARING_COLUMNS =
    'enabled, instance_id, feed_seq, journal_epoch, applied_through, last_feed_at, last_seen_at, last_applied_at, last_applied_count, refusals, last_error, target, mossydew_url, mossydew_token, mossydew_cursor';

function refusalsOf(raw: string): TaskRefusal[] {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TaskRefusal[]) : [];
}

export class SqliteTaskSharingRepository implements TaskSharingRepository {
    constructor(private readonly database: SqliteDatabase) {}

    find(): TaskSharing | null {
        const row = this.database.get<TaskSharingRow>(`SELECT ${TASK_SHARING_COLUMNS} FROM task_sharing WHERE id = 1`);
        if (row === undefined) {
            return null;
        }
        return TaskSharing.restore({
            enabled: row.enabled === 1,
            instanceId: row.instance_id,
            feedSeq: row.feed_seq,
            journalEpoch: row.journal_epoch,
            appliedThrough: row.applied_through,
            lastFeedAt: RowValues.instantOrNull(row.last_feed_at),
            lastSeenAt: RowValues.instantOrNull(row.last_seen_at),
            lastAppliedAt: RowValues.instantOrNull(row.last_applied_at),
            lastAppliedCount: row.last_applied_count,
            refusals: refusalsOf(row.refusals),
            lastError: row.last_error,
            target: TASK_TARGETS.find((target) => target === row.target) ?? TaskTarget.SuperProductivity,
            mossydewUrl: row.mossydew_url,
            mossydewToken: row.mossydew_token,
            mossydewCursor: row.mossydew_cursor,
        });
    }

    save(sharing: TaskSharing): void {
        if (!this.database.isTransaction()) {
            throw new Error('Task sharing is saved inside a transaction.');
        }
        const state = sharing.toState();
        this.database.run(
            `INSERT INTO task_sharing (id, ${TASK_SHARING_COLUMNS})
                VALUES (1, :enabled, :instanceId, :feedSeq, :journalEpoch, :appliedThrough, :lastFeedAt, :lastSeenAt, :lastAppliedAt,
                    :lastAppliedCount, :refusals, :lastError, :target, :mossydewUrl, :mossydewToken,
                    :mossydewCursor)
                ON CONFLICT (id) DO UPDATE SET enabled = excluded.enabled, instance_id = excluded.instance_id, feed_seq = excluded.feed_seq,
                    journal_epoch = excluded.journal_epoch, applied_through = excluded.applied_through, last_feed_at = excluded.last_feed_at,
                    last_seen_at = excluded.last_seen_at, last_applied_at = excluded.last_applied_at,
                    last_applied_count = excluded.last_applied_count, refusals = excluded.refusals, last_error = excluded.last_error,
                    target = excluded.target, mossydew_url = excluded.mossydew_url, mossydew_token = excluded.mossydew_token,
                    mossydew_cursor = excluded.mossydew_cursor`,
            {
                enabled: state.enabled ? 1 : 0,
                instanceId: state.instanceId,
                feedSeq: state.feedSeq,
                journalEpoch: state.journalEpoch,
                appliedThrough: state.appliedThrough,
                lastFeedAt: state.lastFeedAt?.toString() ?? null,
                lastSeenAt: state.lastSeenAt?.toString() ?? null,
                lastAppliedAt: state.lastAppliedAt?.toString() ?? null,
                lastAppliedCount: state.lastAppliedCount,
                refusals: JSON.stringify(state.refusals),
                lastError: state.lastError,
                target: state.target,
                mossydewUrl: state.mossydewUrl,
                mossydewToken: state.mossydewToken,
                mossydewCursor: state.mossydewCursor,
            },
        );
    }
}
