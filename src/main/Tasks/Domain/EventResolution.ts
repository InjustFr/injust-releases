import type { Instant } from '../../Shared/Domain/Instant';
import { WorkStatus, WorkStatuses } from '../../Shared/Domain/WorkStatus';
import { ClosedLaterInInjust } from './Exception/ClosedLaterInInjust';
import { JournalEventType, type JournalEvent } from './JournalEvent';

export interface SharedItemState {
    readonly status: WorkStatus;
    readonly completedAt: Instant | null;
}

export type Resolution =
    | { readonly type: 'set'; readonly status: WorkStatus; readonly at: Instant }
    | { readonly type: 'none' }
    | { readonly type: 'refuse'; readonly error: ClosedLaterInInjust };

const NONE: Resolution = { type: 'none' };

export const EventResolution = {
    at(event: JournalEvent, now: Instant): Instant {
        return now.isBefore(event.at) ? now : event.at;
    },

    resolve(event: JournalEvent, item: SharedItemState | null, now: Instant): Resolution {
        if (item === null) {
            return NONE;
        }
        const at = EventResolution.at(event, now);
        const open = WorkStatuses.isOpen(item.status);
        switch (event.type) {
            case JournalEventType.Done:
                return open ? { type: 'set', status: WorkStatus.Done, at } : NONE;
            case JournalEventType.Skipped:
                return open ? { type: 'set', status: WorkStatus.Skipped, at } : NONE;
            case JournalEventType.Reopened:
                if (open) {
                    return NONE;
                }
                if (item.completedAt === null || item.completedAt.isBefore(event.at)) {
                    return { type: 'set', status: WorkStatus.Todo, at };
                }
                return { type: 'refuse', error: new ClosedLaterInInjust() };
        }
    },
};
