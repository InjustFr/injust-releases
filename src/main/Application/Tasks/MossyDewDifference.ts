import type { TaskFeed as TaskFeedDocument, TaskFeedItem } from '../../../contract/taskFeed';
import { Day } from '../../Domain/Shared/Day';
import type { MossyDewLink, MossyDewPending } from '../../Domain/Tasks/MossyDewLink';
import type { MossyDewContent, MossyDewOperation } from './MossyDewApi';

export const MOSSYDEW_WINDOW_DAYS = 14;
export const MOSSYDEW_TITLE_MAX = 200;

export interface PlannedOperation {
    readonly item: string;
    readonly operation: MossyDewOperation;
}

export interface MossyDewDifference {
    readonly creates: readonly TaskFeedItem[];
    readonly operations: readonly PlannedOperation[];
    readonly marked: readonly MossyDewLink[];
}

export function mossyDewContent(item: TaskFeedItem): MossyDewContent {
    const release = (item.tags[0] ?? '').trim();
    const ofRelease = item.kind === 'step' || (item.kind === 'stage' && item.due !== null);
    const title = ofRelease && release !== '' ? `${item.title} · ${release}` : item.title;
    return {
        title: Array.from(title).slice(0, MOSSYDEW_TITLE_MAX).join(''),
        notes: item.block,
        dueOn: item.due,
        externalRevision: item.rev,
    };
}

export function mossyDewDifference(
    feed: Pick<TaskFeedDocument, 'today' | 'open' | 'closed'>,
    links: readonly MossyDewLink[],
): MossyDewDifference {
    const last = Day.of(feed.today).plus(MOSSYDEW_WINDOW_DAYS).toString();
    const wanted = new Map(feed.open.filter((item) => item.due === null || item.due <= last).map((item) => [item.id, item]));
    const done = new Set(feed.closed.filter((closed) => closed.status === 'done').map((closed) => closed.id));
    const operations: PlannedOperation[] = [];
    const marked: MossyDewLink[] = [];
    for (const link of links) {
        const item = wanted.get(link.item);
        let pending: MossyDewPending | null = null;
        if (item !== undefined) {
            if (link.revision !== item.rev) {
                operations.push({ item: link.item, operation: { op: 'edit', id: link.taskId, ...mossyDewContent(item) } });
            }
            if (link.done) {
                pending = 'reopen';
            }
        } else if (!link.done) {
            pending = done.has(link.item) ? 'complete' : 'delete';
        }
        if (pending !== null) {
            operations.push({ item: link.item, operation: { op: pending, id: link.taskId } });
        }
        if (pending !== link.pending) {
            marked.push({ ...link, pending });
        }
    }
    const linked = new Set(links.map((link) => link.item));
    return { creates: [...wanted.values()].filter((item) => !linked.has(item.id)), operations, marked };
}
