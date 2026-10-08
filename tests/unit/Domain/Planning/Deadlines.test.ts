import { describe, expect, it } from 'vitest';
import { Deadlines } from '../../../../src/main/Domain/Planning/Deadlines';
import type { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';
import { day, newRelease, planOf, stepOf, withStep } from '../../../support/ReleaseFixtures';

const today = day('2026-10-08');

describe('Deadlines', () => {
    it('D2 makes an open step overdue only once its deadline is before today', () => {
        expect(Deadlines.isOverdue('todo', day('2026-10-07'), today)).toBe(true);
        expect(Deadlines.isOverdue('in_progress', day('2026-01-01'), today)).toBe(true);
        expect(Deadlines.isOverdue('todo', today, today)).toBe(false);
        expect(Deadlines.isOverdue('todo', day('2026-10-09'), today)).toBe(false);
        expect(Deadlines.isOverdue('todo', null, today)).toBe(false);
        for (const status of ['done', 'skipped'] satisfies WorkStatus[]) {
            expect(Deadlines.isOverdue(status, day('2026-10-07'), today)).toBe(false);
        }
    });

    it('D2 judges overdue across a year boundary', () => {
        expect(Deadlines.isOverdue('todo', day('2026-12-31'), day('2027-01-01'))).toBe(true);
        expect(Deadlines.isOverdue('todo', day('2027-01-01'), day('2027-01-01'))).toBe(false);
    });

    it('D2 lets a pinned step of an unscheduled release be overdue, never an unpinned one', () => {
        const ep = newRelease('Untitled EP', 'ep');
        const plan = withStep(planOf(ep), 'photo_shoot', { pinnedOn: day('2026-10-07'), moved: true });
        const pinned = stepOf(plan, 'photo_shoot');
        const unpinned = stepOf(plan, 'visual_brief');
        expect(Deadlines.isOverdue(pinned.status(), plan.deadlineOf(pinned, null), today)).toBe(true);
        expect(Deadlines.isOverdue(unpinned.status(), plan.deadlineOf(unpinned, null), today)).toBe(false);
    });

    it('D5 makes an open step due soon from today to today + 7', () => {
        expect(Deadlines.isDueSoon('todo', today, today)).toBe(true);
        expect(Deadlines.isDueSoon('in_progress', day('2026-10-15'), today)).toBe(true);
        expect(Deadlines.isDueSoon('todo', day('2026-10-16'), today)).toBe(false);
        expect(Deadlines.isDueSoon('todo', day('2026-10-07'), today)).toBe(false);
        expect(Deadlines.isDueSoon('done', today, today)).toBe(false);
        expect(Deadlines.isDueSoon('todo', null, today)).toBe(false);
        expect(Deadlines.isDueSoon('todo', day('2027-01-07'), day('2026-12-31'))).toBe(true);
        expect(Deadlines.isDueSoon('todo', day('2027-01-08'), day('2026-12-31'))).toBe(false);
    });
});
