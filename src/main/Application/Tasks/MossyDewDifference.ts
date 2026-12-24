import type { TaskFeed as TaskFeedDocument, TaskFeedItem } from '../../../contract/taskFeed';
import { Day } from '../../Domain/Shared/Day';
import type { MossyDewLink } from '../../Domain/Tasks/MossyDewLink';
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
    readonly revived: readonly MossyDewLink[];
    readonly doomed: readonly MossyDewLink[];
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
    const revived: MossyDewLink[] = [];
    const doomed: MossyDewLink[] = [];
    for (const link of links) {
        const item = wanted.get(link.item);
        const plan = (operation: MossyDewOperation): void => {
            operations.push({ item: link.item, operation });
        };
        if (link.deleting && (item !== undefined || done.has(link.item))) {
            revived.push(link);
        }
        if (item !== undefined) {
            if (link.revision !== item.rev) {
                plan({ op: 'edit', id: link.taskId, ...mossyDewContent(item) });
            }
            if (link.done) {
                plan({ op: 'reopen', id: link.taskId });
            }
        } else if (!link.done && done.has(link.item)) {
            plan({ op: 'complete', id: link.taskId });
        } else if (!link.done) {
            doomed.push(link);
            plan({ op: 'delete', id: link.taskId });
        }
    }
    const linked = new Set(links.map((link) => link.item));
    return { creates: [...wanted.values()].filter((item) => !linked.has(item.id)), operations, revived, doomed };
}
