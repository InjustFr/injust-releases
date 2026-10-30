import { describe, expect, it } from 'vitest';
import { Plan } from '../../../../src/main/Domain/Planning/Plan';
import { PlanTemplates } from '../../../../src/main/Domain/Planning/Template/PlanTemplates';
import type { StepKey } from '../../../../src/main/Domain/Planning/Template/StepKey';
import { newId } from '../../../../src/main/Domain/Shared/Id';
import { LATER, NOW } from '../../../support/SongFixtures';
import { day, newRelease, planOf, stepOf, withStep } from '../../../support/ReleaseFixtures';

const keys = (plan: Plan): (StepKey | null)[] => plan.steps().map((step) => step.key());

describe('Plan reconcile (P5)', () => {
    it('single → EP adds the lead single slot and the tracklist reveal, and takes the EP offsets', () => {
        const plan = planOf(newRelease('She Needs Help', 'single'));
        const before = new Map(plan.steps().map((step) => [step.key(), step.id()]));
        plan.reconcile(PlanTemplates.for('ep'), LATER);
        expect(keys(plan)).toEqual(
            PlanTemplates.for('ep')
                .steps()
                .map((step) => step.key),
        );
        expect(stepOf(plan, 'mix_approved').offsetDays()).toBe(-70);
        expect(stepOf(plan, 'mix_approved').id()).toBe(before.get('mix_approved'));
        expect([stepOf(plan, 'photo_shoot').id(), stepOf(plan, 'photo_shoot').offsetDays()]).toEqual([before.get('photo_shoot'), -84]);
        expect(stepOf(plan, 'lead_single_out').createdAt()).toEqual(LATER);
    });

    it('EP → album adds the second single slot', () => {
        const plan = planOf(newRelease('Untitled EP', 'ep'));
        plan.reconcile(PlanTemplates.for('album'), LATER);
        expect(plan.steps()).toHaveLength(32);
        expect(stepOf(plan, 'second_single_out').offsetDays()).toBe(-35);
    });

    it('album → EP removes the untouched second slot and keeps it when done, skipped, started, moved, retitled or annotated', () => {
        const album = newRelease('Darkest Memories', 'album');
        const untouched = planOf(album);
        untouched.reconcile(PlanTemplates.for('ep'), LATER);
        expect(keys(untouched)).not.toContain('second_single_out');
        for (const change of [
            { status: 'done' as const },
            { status: 'skipped' as const },
            { status: 'in_progress' as const },
            { offsetDays: -42, moved: true },
            { pinnedOn: day('2027-08-13'), moved: true },
            { notes: 'Maybe the acoustic one.' },
            { title: 'Acoustic single out' },
        ]) {
            const plan = withStep(planOf(album), 'second_single_out', change);
            plan.reconcile(PlanTemplates.for('ep'), LATER);
            expect(keys(plan), JSON.stringify(change)).toContain('second_single_out');
        }
    });

    it('album → EP keeps an untouched second slot that has files', () => {
        const plan = planOf(newRelease('Darkest Memories', 'album'));
        const slot = stepOf(plan, 'second_single_out').id();
        plan.reconcile(PlanTemplates.for('ep'), LATER, new Set([slot]));
        expect(keys(plan)).toContain('second_single_out');
        expect(stepOf(plan, 'second_single_out').id()).toBe(slot);
        const other = planOf(newRelease('Darkest Memories', 'album'));
        other.reconcile(PlanTemplates.for('ep'), LATER, new Set([slot]));
        expect(keys(other)).not.toContain('second_single_out');
    });

    it('keeps the offset of a moved step and every custom step', () => {
        const release = newRelease('Untitled EP', 'ep');
        const data = withStep(planOf(release), 'spotify_pitch', { offsetDays: -35, moved: true }).toState();
        const custom = {
            id: newId<'PlanStep'>(),
            key: null,
            title: 'Vinyl test pressing',
            notes: null,
            phase: 'production' as const,
            offsetDays: -90,
            pinnedOn: null,
            moved: false,
            status: 'todo' as const,
            position: 38,
            completedAt: null,
            createdAt: NOW,
        };
        const plan = Plan.restore({ ...data, steps: [...data.steps, custom] });
        plan.reconcile(PlanTemplates.for('single'), LATER);
        expect(stepOf(plan, 'spotify_pitch').offsetDays()).toBe(-35);
        expect(stepOf(plan, 'mix_approved').offsetDays()).toBe(-56);
        expect(
            plan
                .steps()
                .find((step) => step.key() === null)
                ?.title(),
        ).toBe('Vinyl test pressing');
        expect(keys(plan)).not.toContain('lead_single_out');
        expect(stepOf(plan, 'photo_shoot').offsetDays()).toBe(-35);
    });

    it('is idempotent, and leaves an empty plan empty', () => {
        const plan = planOf(newRelease('Untitled EP', 'ep'));
        plan.reconcile(PlanTemplates.for('album'), LATER);
        const once = plan.toState();
        plan.reconcile(PlanTemplates.for('album'), LATER);
        expect(plan.toState()).toEqual(once);
        const empty = Plan.empty(newId<'Release'>());
        empty.reconcile(PlanTemplates.for('album'), LATER);
        expect(empty.steps()).toEqual([]);
    });
});
