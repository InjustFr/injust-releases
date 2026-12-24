import type { TaskSharingRepository } from '../../Domain/Tasks/TaskSharingRepository';
import { TaskTarget } from '../../Domain/Tasks/TaskTarget';
import type { ApplyTaskJournalHandler } from './ApplyTaskJournal/ApplyTaskJournalHandler';
import type { PublishTaskFeedHandler } from './PublishTaskFeed/PublishTaskFeedHandler';
import type { SyncMossyDewHandler } from './SyncMossyDew/SyncMossyDewHandler';
import type { TaskShare } from './TaskShare';

export class TaskSync {
    constructor(
        private readonly sharing: TaskSharingRepository,
        private readonly feed: Pick<PublishTaskFeedHandler, 'attempt'>,
        private readonly journal: Pick<ApplyTaskJournalHandler, 'handle'>,
        private readonly mossydew: Pick<SyncMossyDewHandler, 'handle'>,
    ) {}

    async publish(): Promise<TaskShare | null> {
        if (this.onMossyDew()) {
            return this.mossydew.handle();
        }
        const attempt = await this.feed.attempt();
        return attempt === null ? null : { error: attempt.error, applied: 0, refused: 0 };
    }

    async read(): Promise<TaskShare> {
        if (this.onMossyDew()) {
            return (await this.mossydew.handle()) ?? { error: null, applied: 0, refused: 0 };
        }
        const outcome = await this.journal.handle();
        return { error: null, applied: outcome.applied, refused: outcome.refused };
    }

    private onMossyDew(): boolean {
        return this.sharing.find()?.target() === TaskTarget.MossyDew;
    }
}
