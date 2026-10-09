import { describe, expect, it } from 'vitest';
import { EmptyStepTitle } from '../../../../src/main/Domain/Planning/Exception/EmptyStepTitle';
import { GatedStepIsAutomatic } from '../../../../src/main/Domain/Planning/Exception/GatedStepIsAutomatic';
import { OffsetOutOfRange } from '../../../../src/main/Domain/Planning/Exception/OffsetOutOfRange';
import { PlanNeedsReleaseDate } from '../../../../src/main/Domain/Planning/Exception/PlanNeedsReleaseDate';
import { TemplateStepNotDeletable } from '../../../../src/main/Domain/Planning/Exception/TemplateStepNotDeletable';
import { Plan } from '../../../../src/main/Domain/Planning/Plan';
import { NotFound } from '../../../../src/main/Domain/Shared/Exception/NotFound';
import { newId } from '../../../../src/main/Domain/Shared/Id';
import { LATER, NOW } from '../../../support/SongFixtures';
import { day, newRelease, planOf, stepOf } from '../../../support/ReleaseFixtures';

const epPlan = (): Plan => planOf(newRelease('Untitled EP', 'ep', '2027-09-17'));

describe('Plan step rules', () => {
    it('P8 records completedAt on done or skipped and clears it on reopen', () => {
        const plan = epPlan();
        const id = stepOf(plan, 'spotify_pitch').id();
        plan.setStepStatus(id, 'in_progress', NOW);
        expect([plan.stepById(id).status(), plan.stepById(id).completedAt()]).toEqual(['in_progress', null]);
        plan.setStepStatus(id, 'done', LATER);
        expect([plan.stepById(id).status(), plan.stepById(id).completedAt()]).toEqual(['done', LATER]);
        plan.setStepStatus(id, 'done', NOW);
        expect(plan.stepById(id).completedAt()).toEqual(LATER);
        plan.setStepStatus(id, 'skipped', NOW);
        expect([plan.stepById(id).status(), plan.stepById(id).completedAt()]).toEqual(['skipped', NOW]);
        plan.setStepStatus(id, 'todo', LATER);
        expect([plan.stepById(id).status(), plan.stepById(id).completedAt()]).toEqual(['todo', null]);
    });

    it('X2 refuses to start or complete a gated step by hand, but lets it be skipped and reopened', () => {
        const plan = epPlan();
        for (const key of ['mix_approved', 'master_delivered', 'lead_single_out'] as const) {
            const id = stepOf(plan, key).id();
            expect(() => {
                plan.setStepStatus(id, 'done', NOW);
            }, key).toThrow(GatedStepIsAutomatic);
            expect(() => {
                plan.setStepStatus(id, 'in_progress', NOW);
            }, key).toThrow(GatedStepIsAutomatic);
            plan.setStepStatus(id, 'skipped', NOW);
            expect(plan.stepById(id).status()).toBe('skipped');
            plan.setStepStatus(id, 'todo', NOW);
            expect(plan.stepById(id).status()).toBe('todo');
        }
    });

    it('refuses an unknown step', () => {
        expect(() => {
            epPlan().setStepStatus(newId<'PlanStep'>(), 'done', NOW);
        }).toThrow(NotFound);
    });

    it('P10 adds a custom step with a title, a phase and an offset, after every template step', () => {
        const plan = epPlan();
        const step = plan.addStep(newId<'PlanStep'>(), '  Vinyl   test pressing ', 'production', -90, NOW);
        expect(step.toState()).toMatchObject({
            key: null,
            title: 'Vinyl test pressing',
            phase: 'production',
            offsetDays: -90,
            moved: false,
            pinnedOn: null,
            status: 'todo',
            position: 38,
            createdAt: NOW,
        });
        expect(plan.addStep(newId<'PlanStep'>(), 'Listening party', 'release', 0, NOW).position()).toBe(39);
        expect(plan.steps()).toHaveLength(39);
        expect(Plan.empty(newId<'Release'>()).addStep(newId<'PlanStep'>(), 'Archive the stems', 'review', 30, NOW).position()).toBe(38);
    });

    it('P10 refuses an empty title and an offset outside −730..365', () => {
        const plan = epPlan();
        expect(() => plan.addStep(newId<'PlanStep'>(), '   ', 'production', 0, NOW)).toThrow(EmptyStepTitle);
        expect(plan.addStep(newId<'PlanStep'>(), 'Earliest', 'production', -730, NOW).offsetDays()).toBe(-730);
        expect(plan.addStep(newId<'PlanStep'>(), 'Latest', 'review', 365, NOW).offsetDays()).toBe(365);
        for (const offset of [-731, 366, 1.5]) {
            expect(() => plan.addStep(newId<'PlanStep'>(), 'Out of range', 'review', offset, NOW), String(offset)).toThrow(
                OffsetOutOfRange,
            );
        }
        try {
            plan.addStep(newId<'PlanStep'>(), 'Out of range', 'review', 400, NOW);
            expect.unreachable();
        } catch (error) {
            expect((error as OffsetOutOfRange).params).toEqual({ min: -730, max: 365 });
        }
    });

    it('P10 turns a deadline into an offset from D, and needs D for it', () => {
        const plan = epPlan();
        const step = plan.addStepOn(newId<'PlanStep'>(), 'Listening party', 'release', day('2027-09-10'), day('2027-09-17'), NOW);
        expect(step.offsetDays()).toBe(-7);
        expect(plan.deadlineOf(step, day('2027-09-17'))?.toString()).toBe('2027-09-10');
        expect(() => plan.addStepOn(newId<'PlanStep'>(), 'Listening party', 'release', day('2027-09-10'), null, NOW)).toThrow(
            PlanNeedsReleaseDate,
        );
        expect(() => plan.addStepOn(newId<'PlanStep'>(), 'Too early', 'release', day('2025-09-10'), day('2027-09-17'), NOW)).toThrow(
            OffsetOutOfRange,
        );
    });

    it('P11 overrides a template title, and clearing it restores the template title', () => {
        const plan = epPlan();
        const id = stepOf(plan, 'artwork_ready').id();
        plan.editStep(id, '  Cover   painted ', '  Ask Léa for the layered file. ');
        expect([plan.stepById(id).title(), plan.stepById(id).notes()]).toEqual(['Cover painted', 'Ask Léa for the layered file.']);
        plan.editStep(id, '   ', null);
        expect([plan.stepById(id).title(), plan.stepById(id).notes()]).toEqual([null, null]);
        plan.editStep(id, null, 'x'.repeat(2100));
        expect(plan.stepById(id).notes()).toHaveLength(2000);
    });

    it('P10 keeps a custom step titled', () => {
        const plan = epPlan();
        const id = plan.addStep(newId<'PlanStep'>(), 'Vinyl test pressing', 'production', -90, NOW).id();
        expect(() => {
            plan.editStep(id, '  ', null);
        }).toThrow(EmptyStepTitle);
        expect(() => {
            plan.editStep(id, null, null);
        }).toThrow(EmptyStepTitle);
        plan.editStep(id, 'Vinyl proofs', null);
        expect(plan.stepById(id).title()).toBe('Vinyl proofs');
    });

    it('P6 deletes custom steps and refuses template steps', () => {
        const plan = epPlan();
        const id = plan.addStep(newId<'PlanStep'>(), 'Vinyl test pressing', 'production', -90, NOW).id();
        plan.deleteStep(id);
        expect(plan.steps()).toHaveLength(37);
        expect(() => {
            plan.deleteStep(stepOf(plan, 'stats_reviewed').id());
        }).toThrow(TemplateStepNotDeletable);
        expect(() => {
            plan.deleteStep(id);
        }).toThrow(NotFound);
    });
});
