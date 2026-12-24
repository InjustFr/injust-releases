import type { TaskSharingView } from '../../../contract/views';
import type { TaskSharingRepository } from '../../Domain/Tasks/TaskSharingRepository';
import { TaskTarget } from '../../Domain/Tasks/TaskTarget';
import type { ApplyTaskJournalHandler } from './ApplyTaskJournal/ApplyTaskJournalHandler';
import type { PluginArchive } from './PluginArchive';
import type { TaskFeedStore } from './TaskFeedStore';

export class TaskSharingViews {
    constructor(
        private readonly sharing: TaskSharingRepository,
        private readonly store: TaskFeedStore,
        private readonly archive: PluginArchive,
        private readonly journal: Pick<ApplyTaskJournalHandler, 'issue'>,
        private readonly displayPath: (path: string) => string,
    ) {}

    view(): TaskSharingView {
        const state = this.sharing.find()?.toState() ?? null;
        return {
            enabled: state?.enabled ?? false,
            target: state?.target ?? TaskTarget.SuperProductivity,
            mossydewUrl: state?.mossydewUrl ?? null,
            tokenStored: (state?.mossydewToken ?? null) !== null,
            pluginAvailable: this.archive.bytes() !== null,
            feedFile: this.displayPath(this.store.path()),
            lastFeedAt: state?.lastFeedAt?.toString() ?? null,
            lastSeenAt: state?.lastSeenAt?.toString() ?? null,
            lastAppliedAt: state?.lastAppliedAt?.toString() ?? null,
            lastAppliedCount: state?.lastAppliedCount ?? 0,
            refusals: (state?.refusals ?? [])
                .map((refusal) => ({
                    at: refusal.at,
                    title: refusal.title,
                    error: { type: refusal.type, params: { ...refusal.params }, violations: [] },
                }))
                .reverse(),
            lastError: state?.lastError ?? null,
            journalIssue: state?.enabled === true && state.target === TaskTarget.SuperProductivity ? this.journal.issue() : null,
        };
    }
}
