import { describe, expect, it } from 'vitest';
import { PlanQueue, type QueueRow } from '../../../../src/main/Domain/Publishing/PlanQueue';
import { Post } from '../../../../src/main/Domain/Publishing/Post';
import { PostKey } from '../../../../src/main/Domain/Publishing/PostKey';
import { PostKind } from '../../../../src/main/Domain/Publishing/PostKind';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import type { Id } from '../../../../src/main/Domain/Shared/Id';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';
import { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';

const day = (n: number): Day => Day.of('2027-07-01').plus(n - 1);
const id = (name: string): Id<'Post'> => name.padEnd(26, '0') as Id<'Post'>;
const row = (name: string, n: number, blankRhythm = false): QueueRow => ({ id: id(name), day: day(n), blankRhythm });
const every = (day: Day): Day => day.plus(1);
const QUEUE = [row('A', 1), row('B', 2), row('C', 3), row('D', 4)];

const after = (shift: ReturnType<typeof PlanQueue.move>): Record<string, number> =>
    Object.fromEntries([...shift.days].map(([key, value]) => [key.slice(0, 1), day(1).daysUntil(value) + 1]));

describe('PlanQueue (V8)', () => {
    it.each([
        ['moves a video to a free day: the queue behind it slides back, the last day is freed', 'C', 10, { D: 3 }],
        ['moves a video onto an occupied day: a pure reorder, the others move one slot towards its old day', 'A', 3, { B: 1, C: 2, D: 4 }],
        ['moves a later video onto an earlier occupied day', 'C', 1, { A: 2, B: 3, D: 4 }],
        ['moves the last video to the front', 'D', 1, { A: 2, B: 3, C: 4 }],
        ['moves the first video to the last day', 'A', 4, { B: 1, C: 2, D: 3 }],
        ['moving a video onto its own day changes nothing', 'B', 2, { C: 3, D: 4 }],
    ])('%s', (_, moved, to, expected) => {
        expect(after(PlanQueue.move(QUEUE, id(moved), day(to), every))).toEqual(expected);
    });

    it('puts an added video in: the videos from its day shift, the last one takes the next rhythm day', () => {
        expect(after(PlanQueue.move(QUEUE, null, day(2), every))).toEqual({ B: 3, C: 4, D: 5 });
        expect(after(PlanQueue.move(QUEUE, null, day(9), every))).toEqual({});
    });

    it('takes a deleted video out: the queue behind it slides back', () => {
        expect(after(PlanQueue.remove(QUEUE, id('B')))).toEqual({ C: 2, D: 3 });
        expect(after(PlanQueue.remove(QUEUE, id('D')))).toEqual({});
        expect(after(PlanQueue.remove(QUEUE, id('Z')))).toEqual({});
    });

    it('deletes the blank rhythm rows of the day a video takes, and shifts the rest only when a video is left there', () => {
        const queue = [row('A', 1, true), row('B', 2), row('C', 3, true)];
        const alone = PlanQueue.move(queue, id('B'), day(1), every);
        expect(alone.deleted).toEqual([id('A')]);
        expect(after(alone)).toEqual({ C: 2 });
        const crowded = PlanQueue.move([row('A', 1), row('R', 1, true), row('B', 2)], id('B'), day(1), every);
        expect(crowded.deleted).toEqual([id('R')]);
        expect(after(crowded)).toEqual({ A: 2 });
    });

    it('keeps in the queue only the open rows from today, except release-week rows and posting steps', () => {
        const now = Instant.of('2027-07-01T08:00:00Z');
        const today = day(5);
        const added = (n: number, name: string, status: WorkStatus = WorkStatus.Todo): Post =>
            Post.added(id(name), day(n), { songId: null, kind: PostKind.Milestone, title: name, notes: null }, status, day(1), now);
        const release = '01J9ZQ3W4X5Y6Z7A8B9C0D0001' as Id<'Release'>;
        const step = '01J9ZQ3W4X5Y6Z7A8B9C0D0002' as Id<'PlanStep'>;
        const week = Post.fromSlot(id('W'), PostKey.week(release, 0, 0), { day: day(6), songId: null, kind: null }, now);
        const stepRecord = Post.fromSlot(id('S'), PostKey.step(step), { day: day(6), songId: null, kind: null }, now);
        const queue = PlanQueue.of(
            [
                added(8, 'LATE'),
                added(5, 'TODAY'),
                added(4, 'PAST'),
                added(6, 'DONE', WorkStatus.Done),
                added(5, 'SKIP', WorkStatus.Skipped),
                week,
                stepRecord,
            ],
            today,
        );
        expect(queue.map((entry) => entry.id.slice(0, 5))).toEqual(['TODAY', 'LATE0']);
    });
});
