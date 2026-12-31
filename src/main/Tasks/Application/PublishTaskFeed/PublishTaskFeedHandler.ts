import { TASK_FEED_FORMAT, TASK_FEED_VERSION, type TaskFeed as TaskFeedDocument } from '../../../../contract/taskFeed';
import type { PreferencesRepository } from '../../../Preferences/Domain/PreferencesRepository';
import type { Instant } from '../../../Shared/Domain/Instant';
import { InvalidTaskSharing } from '../../Domain/Exception/InvalidTaskSharing';
import { TaskFeedUnwritable } from '../../Domain/Exception/TaskFeedUnwritable';
import type { TaskSharing } from '../../Domain/TaskSharing';
import type { TaskSharingRepository } from '../../Domain/TaskSharingRepository';
import { CatalogIndex } from '../../../Publishing/Application/CatalogIndex';
import { ReleaseViews } from '../../../Overview/Application/ReleaseViews';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import type { Logger } from '../../../Shared/Application/Logger';
import type { ShowSessionHandler } from '../../../Preferences/Application/ShowSession/ShowSessionHandler';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { CatalogueTitles } from '../CatalogueTitles';
import type { Digest } from '../Digest';
import { TaskFeed } from '../TaskFeed';
import type { TaskFeedStore } from '../TaskFeedStore';
import type { TaskSharingScheduler } from '../TaskSharingScheduler';

export interface PublishAttempt {
    readonly at: Instant;
    readonly error: InvalidTaskSharing | null;
}

export class PublishTaskFeedHandler {
    constructor(
        private readonly sharing: TaskSharingRepository,
        private readonly reader: CatalogReader,
        private readonly preferences: PreferencesRepository,
        private readonly session: ShowSessionHandler,
        private readonly titles: CatalogueTitles,
        private readonly digest: Digest,
        private readonly store: TaskFeedStore,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly scheduler: TaskSharingScheduler,
        private readonly logger: Logger,
    ) {}

    async attempt(): Promise<PublishAttempt | null> {
        const sharing = this.sharing.find();
        const now = this.today.now();
        if (sharing === null) {
            return null;
        }
        const seq = sharing.nextSeq();
        try {
            await this.store.write(`${JSON.stringify(this.document(sharing, seq, now), null, 2)}\n`);
        } catch (error) {
            this.logger.error('The task file could not be written', error);
            const failure = error instanceof InvalidTaskSharing ? error : new TaskFeedUnwritable();
            this.record((current) => {
                current.failed(failure.key, now);
            });
            this.scheduler.published(now);
            return { at: now, error: failure };
        }
        this.record((current) => {
            current.published(seq, now);
        });
        this.scheduler.published(now);
        return { at: now, error: null };
    }

    document(sharing: TaskSharing, seq: number, now: Instant): TaskFeedDocument {
        const today = this.today.date();
        const language = this.session.handle().language;
        const epoch = sharing.journalEpoch();
        const base = {
            format: TASK_FEED_FORMAT,
            version: TASK_FEED_VERSION,
            instance: sharing.instanceId(),
            seq,
            generatedAt: now.toString(),
            today: today.toString(),
            language,
            journal: {
                epoch,
                appliedThrough: sharing.appliedThrough(),
                refused: sharing
                    .refusals()
                    .filter((refusal) => refusal.epoch === epoch)
                    .map((refusal) => ({
                        event: refusal.event,
                        item: refusal.item,
                        reason: { type: refusal.type, params: { ...refusal.params } },
                    })),
            },
        } as const;
        if (!sharing.isEnabled()) {
            return { ...base, state: 'paused', open: [], closed: [] };
        }
        const index = new CatalogIndex(this.reader.snapshot());
        const feed = new TaskFeed(
            {
                index,
                views: new ReleaseViews(index, today, new Set()),
                today,
                now,
                language,
                platforms: this.preferences.get().publishing().platforms,
            },
            this.titles,
            this.digest,
        );
        return { ...base, state: 'on', open: feed.open(), closed: feed.closed() };
    }

    private record(change: (sharing: TaskSharing) => void): void {
        this.transaction.run(() => {
            const current = this.sharing.find();
            if (current !== null) {
                change(current);
                this.sharing.save(current);
            }
        });
    }
}
