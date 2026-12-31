import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Post } from './Post';
import { PostOrigin } from './PostOrigin';

export interface QueueRow {
    readonly id: Id<'Post'>;
    readonly day: Day;
    readonly blankRhythm: boolean;
}

export interface Shift {
    readonly days: ReadonlyMap<Id<'Post'>, Day>;
    readonly deleted: readonly Id<'Post'>[];
}

const order = (a: Post, b: Post): number =>
    b.day().daysUntil(a.day()) || a.createdAt().epochMs() - b.createdAt().epochMs() || (a.id() < b.id() ? -1 : a.id() > b.id() ? 1 : 0);

export const PlanQueue = {
    isInQueue(post: Post, today: Day): boolean {
        const origin = post.slot()?.origin;
        return post.isOpen() && !post.day().isBefore(today) && origin !== PostOrigin.Week && origin !== PostOrigin.Step;
    },

    of(posts: readonly Post[], today: Day): QueueRow[] {
        return posts
            .filter((post) => PlanQueue.isInQueue(post, today))
            .sort(order)
            .map((post) => ({ id: post.id(), day: post.day(), blankRhythm: post.isBlank() && post.slot()?.origin === PostOrigin.Rhythm }));
    },

    remove(queue: readonly QueueRow[], id: Id<'Post'>): Shift {
        return PlanQueue.move(queue, id, null, (day) => day);
    },

    move(queue: readonly QueueRow[], id: Id<'Post'> | null, to: Day | null, nextOnGrid: (day: Day) => Day): Shift {
        const index = queue.findIndex((row) => row.id === id);
        const days = new Map<Id<'Post'>, Day>();
        const freed = queue.at(-1)?.day ?? null;
        const rest = queue.filter((row) => row.id !== id).map((row) => ({ ...row }));
        if (index >= 0) {
            for (let k = index; k < rest.length; k += 1) {
                const row = rest[k];
                const before = queue[k];
                if (row !== undefined && before !== undefined) {
                    rest[k] = { ...row, day: before.day };
                    days.set(row.id, before.day);
                }
            }
        }
        if (to === null) {
            return { days, deleted: [] };
        }
        const deleted = rest.filter((row) => row.blankRhythm && row.day.equals(to)).map((row) => row.id);
        const live = rest.filter((row) => !deleted.includes(row.id));
        const start = live.findIndex((row) => row.day.equals(to));
        for (let k = start < 0 ? live.length : start; k < live.length; k += 1) {
            const row = live[k];
            if (row !== undefined) {
                days.set(row.id, live[k + 1]?.day ?? (index >= 0 ? freed : null) ?? nextOnGrid(row.day));
            }
        }
        return { days, deleted };
    },
};
