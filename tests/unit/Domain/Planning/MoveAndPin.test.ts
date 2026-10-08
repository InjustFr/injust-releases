import { describe, expect, it } from 'vitest';
import { SingleSchedule } from '../../../../src/main/Domain/Catalog/SingleSchedule';
import { OffsetOutOfRange } from '../../../../src/main/Domain/Planning/Exception/OffsetOutOfRange';
import { PlanNeedsReleaseDate } from '../../../../src/main/Domain/Planning/Exception/PlanNeedsReleaseDate';
import { TODAY, day, newRelease, planOf, stepOf } from '../../../support/ReleaseFixtures';

const D = day('2027-09-17');

describe('Moving and pinning steps (P4)', () => {
    it('moves a step to a day: the offset becomes day − D and the step is marked moved', () => {
        const plan = planOf(newRelease('Untitled EP', 'ep', '2027-09-17'));
        const id = stepOf(plan, 'photo_shoot').id();
        plan.moveStep(id, day('2027-06-20'), D);
        const step = plan.stepById(id);
        expect([step.offsetDays(), step.isMoved(), step.pinnedOn()]).toEqual([-89, true, null]);
        expect(plan.deadlineOf(step, D)?.toString()).toBe('2027-06-20');
        expect(plan.deadlineOf(step, day('2027-09-24'))?.toString()).toBe('2027-06-27');
    });

    it('needs D to move a step, and keeps the offset inside −730..365', () => {
        const plan = planOf(newRelease('Untitled EP', 'ep'));
        const id = stepOf(plan, 'photo_shoot').id();
        expect(() => {
            plan.moveStep(id, day('2027-06-20'), null);
        }).toThrow(PlanNeedsReleaseDate);
        expect(() => {
            plan.moveStep(id, day('2025-09-16'), D);
        }).toThrow(OffsetOutOfRange);
        expect(() => {
            plan.moveStep(id, day('2028-09-17'), D);
        }).toThrow(OffsetOutOfRange);
        plan.moveStep(id, day('2025-09-17'), D);
        expect(plan.stepById(id).offsetDays()).toBe(-730);
        plan.moveStep(id, day('2028-09-16'), D);
        expect(plan.stepById(id).offsetDays()).toBe(365);
    });

    it('pins a step with or without D; a pinned step keeps its day when D moves', () => {
        const plan = planOf(newRelease('Untitled EP', 'ep'));
        const id = stepOf(plan, 'photo_shoot').id();
        plan.pinStep(id, day('2027-06-20'), null);
        const step = plan.stepById(id);
        expect([step.pinnedOn()?.toString(), step.isMoved(), step.offsetDays()]).toEqual(['2027-06-20', true, -84]);
        expect(plan.deadlineOf(step, null)?.toString()).toBe('2027-06-20');
        expect(plan.deadlineOf(step, D)?.toString()).toBe('2027-06-20');
        expect(plan.deadlineOf(step, day('2027-10-01'))?.toString()).toBe('2027-06-20');
    });

    it('unpins a step on the same day, which then moves with D', () => {
        const plan = planOf(newRelease('Untitled EP', 'ep', '2027-09-17'));
        const id = stepOf(plan, 'photo_shoot').id();
        plan.pinStep(id, day('2027-06-20'), D);
        plan.pinStep(id, null, D);
        const step = plan.stepById(id);
        expect([step.pinnedOn(), step.offsetDays(), step.isMoved()]).toEqual([null, -89, true]);
        expect(plan.deadlineOf(step, day('2027-09-24'))?.toString()).toBe('2027-06-27');
    });

    it('unpins a step of an unscheduled release back to its offset', () => {
        const plan = planOf(newRelease('Untitled EP', 'ep'));
        const id = stepOf(plan, 'photo_shoot').id();
        plan.pinStep(id, day('2027-06-20'), null);
        plan.pinStep(id, null, null);
        expect([plan.stepById(id).pinnedOn(), plan.stepById(id).offsetDays()]).toEqual([null, -84]);
        plan.pinStep(id, null, null);
        expect(plan.stepById(id).offsetDays()).toBe(-84);
    });

    it('refuses to unpin a step too far from D to be kept as an offset', () => {
        const plan = planOf(newRelease('Untitled EP', 'ep'));
        const id = stepOf(plan, 'photo_shoot').id();
        plan.pinStep(id, day('2024-01-05'), null);
        expect(() => {
            plan.pinStep(id, null, D);
        }).toThrow(OffsetOutOfRange);
    });

    it('moving a pinned step unpins it', () => {
        const plan = planOf(newRelease('Untitled EP', 'ep', '2027-09-17'));
        const id = stepOf(plan, 'photo_shoot').id();
        plan.pinStep(id, day('2027-06-20'), D);
        plan.moveStep(id, day('2027-06-18'), D);
        expect([plan.stepById(id).pinnedOn(), plan.stepById(id).offsetDays()]).toEqual([null, -91]);
    });

    it('X4 honours a moved or pinned slot step for the default single date', () => {
        const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
        const plan = planOf(ep);
        const slot = stepOf(plan, 'lead_single_out').id();
        plan.moveStep(slot, day('2027-07-23'), D);
        expect(SingleSchedule.defaultDate(ep, plan, [], TODAY)?.day.toString()).toBe('2027-07-23');
        plan.pinStep(slot, day('2027-07-16'), D);
        expect(SingleSchedule.defaultDate(ep, plan, [], TODAY)?.day.toString()).toBe('2027-07-16');
    });
});
