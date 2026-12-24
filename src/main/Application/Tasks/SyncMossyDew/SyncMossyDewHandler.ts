import type { Instant } from '../../../Domain/Shared/Instant';
import { InvalidTaskSharing } from '../../../Domain/Tasks/Exception/InvalidTaskSharing';
import { MossyDewUnreachable } from '../../../Domain/Tasks/Exception/MossyDewUnreachable';
import { JournalEventType } from '../../../Domain/Tasks/JournalEvent';
import type { MossyDewLink, MossyDewLinkRepository } from '../../../Domain/Tasks/MossyDewLink';
import { TaskItemId } from '../../../Domain/Tasks/TaskItemId';
import type { TaskSharing } from '../../../Domain/Tasks/TaskSharing';
import type { TaskSharingRepository } from '../../../Domain/Tasks/TaskSharingRepository';
import { TaskTarget } from '../../../Domain/Tasks/TaskTarget';
import type { Logger } from '../../Logger';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ApplyTaskJournalHandler } from '../ApplyTaskJournal/ApplyTaskJournalHandler';
import type { MossyDewApi, MossyDewDeletion, MossyDewResult, MossyDewTask } from '../MossyDewApi';
import { mossyDewContent, mossyDewDifference, type PlannedOperation } from '../MossyDewDifference';
import type { PublishTaskFeedHandler } from '../PublishTaskFeed/PublishTaskFeedHandler';
import type { TaskShare } from '../TaskShare';
import type { TaskSharingScheduler } from '../TaskSharingScheduler';

export const MOSSYDEW_EPOCH = 'mossydew';
export const MOSSYDEW_PROJECT = 'Injust';
export const MOSSYDEW_PROJECT_COLOR = 'berry';
export const MOSSYDEW_BATCH_MAX = 200;

interface Run {
    readonly now: Instant;
    readonly endpoint: string;
    applied: number;
    refused: number;
    events: number;
}

const endpointOf = (sharing: TaskSharing | null): string | null =>
    sharing?.isEnabled() === true && sharing.target() === TaskTarget.MossyDew ? JSON.stringify(sharing.mossydew()) : null;

export class SyncMossyDewHandler {
    private last: Promise<unknown> = Promise.resolve();

    constructor(
        private readonly sharing: TaskSharingRepository,
        private readonly links: MossyDewLinkRepository,
        private readonly api: MossyDewApi,
        private readonly feed: Pick<PublishTaskFeedHandler, 'document'>,
        private readonly journal: Pick<ApplyTaskJournalHandler, 'apply'>,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly scheduler: TaskSharingScheduler,
        private readonly changed: (now: Instant) => void,
        private readonly logger: Logger,
    ) {}

    handle(): Promise<TaskShare | null> {
        const next = this.last.then(() => this.sync());
        this.last = next.catch(() => undefined);
        return next;
    }

    private async sync(): Promise<TaskShare | null> {
        const endpoint = endpointOf(this.sharing.find());
        if (endpoint === null) {
            return null;
        }
        const run: Run = { now: this.today.now(), endpoint, applied: 0, refused: 0, events: 0 };
        this.scheduler.published(run.now);
        this.scheduler.journalRead(run.now);
        let failure: InvalidTaskSharing | null = null;
        try {
            await this.read(run);
            await this.write(run);
        } catch (error) {
            this.logger.error('Sharing with MossyDew failed', error);
            failure = error instanceof InvalidTaskSharing ? error : new MossyDewUnreachable();
        }
        if (this.current(run) !== null) {
            this.record((sharing) => {
                sharing.counted(run.applied, run.now);
                if (failure === null) {
                    sharing.synced(run.now);
                } else {
                    sharing.failed(failure.key, run.now);
                }
            });
        }
        if (run.events > 0) {
            this.changed(run.now);
        }
        return { error: failure, applied: run.applied, refused: run.refused };
    }

    private current(run: Run): TaskSharing | null {
        const sharing = this.sharing.find();
        return endpointOf(sharing) === run.endpoint ? sharing : null;
    }

    private record(change: (sharing: TaskSharing) => void): void {
        this.transaction.run(() => {
            const sharing = this.sharing.find();
            if (sharing !== null) {
                change(sharing);
                this.sharing.save(sharing);
            }
        });
    }

    private async read(run: Run): Promise<void> {
        const sharing = this.current(run);
        if (sharing === null) {
            return;
        }
        const changes = await this.api.changes(sharing.mossydewCursor());
        if (this.current(run) === null) {
            return;
        }
        for (const deletion of changes.deleted) {
            this.forget(run, deletion);
        }
        for (const task of changes.changed) {
            this.observe(run, task);
        }
        this.record((current) => {
            current.readUpTo(changes.cursor);
        });
    }

    private forget(run: Run, deletion: MossyDewDeletion): void {
        const link = this.links.byTask(deletion.id);
        if (link === null) {
            return;
        }
        const remove = (): void => {
            this.links.remove(link.item);
        };
        if (deletion.completedAt !== null && !link.done && link.pending !== 'complete') {
            this.apply(run, link.item, JournalEventType.Done, deletion.completedAt, remove);
        } else if (deletion.completedAt === null && link.pending !== 'delete') {
            this.apply(run, link.item, JournalEventType.Skipped, deletion.deletedAt, remove);
        } else {
            this.transaction.run(remove);
        }
    }

    private observe(run: Run, task: MossyDewTask): void {
        const known = this.links.byTask(task.id);
        const item = known?.item ?? task.externalId;
        if (item === null) {
            return;
        }
        const pending = known?.pending ?? null;
        const ours = pending === (task.done ? 'complete' : 'reopen');
        const link: MossyDewLink = {
            item,
            taskId: task.id,
            revision: task.externalId === null ? (known?.revision ?? null) : task.externalRevision,
            done: task.done,
            pending: ours || (task.done && pending === 'delete') ? null : pending,
        };
        const save = (): void => {
            this.links.save(link);
        };
        if (ours || task.done === (known?.done ?? false)) {
            this.transaction.run(save);
        } else if (task.done) {
            this.apply(run, item, JournalEventType.Done, task.completedAt ?? task.updatedAt, save);
        } else {
            this.apply(run, item, JournalEventType.Reopened, task.updatedAt, save);
        }
    }

    private apply(run: Run, item: string, type: JournalEventType, at: Instant, record: () => void): void {
        const instance = this.sharing.find()?.instanceId() ?? '';
        const event = { seq: 0, instance, item: TaskItemId.parse(item), rawItem: item, type, at };
        const outcome = this.journal.apply(MOSSYDEW_EPOCH, event, run.now, record);
        run.events += 1;
        run.applied += outcome === 'applied' ? 1 : 0;
        run.refused += outcome === 'refused' ? 1 : 0;
    }

    private async write(run: Run): Promise<void> {
        const sharing = this.current(run);
        if (sharing === null) {
            return;
        }
        const difference = mossyDewDifference(this.feed.document(sharing, sharing.feedSeq(), run.now), this.links.all());
        this.transaction.run(() => {
            for (const link of difference.marked) {
                this.links.save(link);
            }
        });
        const operations = [...difference.operations];
        if (difference.creates.length > 0) {
            const projectId = await this.api.createProject(MOSSYDEW_PROJECT, MOSSYDEW_PROJECT_COLOR);
            for (const item of difference.creates) {
                operations.push({
                    item: item.id,
                    operation: { op: 'create', projectId, externalId: item.id, ...mossyDewContent(item) },
                });
            }
        }
        for (let from = 0; from < operations.length && this.current(run) !== null; from += MOSSYDEW_BATCH_MAX) {
            const batch = operations.slice(from, from + MOSSYDEW_BATCH_MAX);
            const results = await this.api.batch(batch.map((planned) => planned.operation));
            if (this.current(run) === null) {
                return;
            }
            batch.forEach((planned, index) => {
                this.settle(run, planned, results[index] ?? { status: 0, task: null });
            });
        }
    }

    private settle(run: Run, { item, operation }: PlannedOperation, { status, task }: MossyDewResult): void {
        const ok = status >= 200 && status < 300;
        const already = status === 422 && operation.op === 'reopen';
        if (operation.op === 'create' && ok && task !== null) {
            this.observe(run, { ...task, externalId: item });
            return;
        }
        if (operation.op === 'delete' && (ok || status === 404)) {
            this.transaction.run(() => {
                this.links.remove(item);
            });
            return;
        }
        if (!ok && !already) {
            if (status !== 404 && !(status === 422 && operation.op === 'complete')) {
                this.logger.error(`MossyDew refused to ${operation.op} ${item}: ${String(status)}`);
            }
            return;
        }
        const link = this.links.byItem(item);
        if (link === null) {
            return;
        }
        this.transaction.run(() => {
            if (operation.op === 'edit') {
                this.links.save({ ...link, revision: operation.externalRevision });
            } else {
                this.links.save({ ...link, done: operation.op === 'complete', pending: null });
            }
        });
    }
}
