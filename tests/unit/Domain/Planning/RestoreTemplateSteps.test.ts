import { describe, expect, it } from 'vitest';
import { Plan } from '../../../../src/main/Domain/Planning/Plan';
import { PlanTemplates } from '../../../../src/main/Domain/Planning/Template/PlanTemplates';
import { newId } from '../../../../src/main/Domain/Shared/Id';
import { LATER, NOW } from '../../../support/SongFixtures';
import { newRelease, planOf, stepOf } from '../../../support/ReleaseFixtures';

describe('Restore template steps (P7)', () => {
    it('generates the whole template on an empty plan', () => {
        const plan = Plan.empty(newId<'Release'>());
        expect(plan.restoreTemplateSteps(PlanTemplates.for('album'), LATER)).toBe(29);
        expect(plan.steps().map((step) => step.key())).toEqual(
            PlanTemplates.for('album')
                .steps()
                .map((step) => step.key),
        );
    });

    it('adds only the missing keys, changes nothing else, and adds nothing the second time', () => {
        const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
        const data = planOf(ep).toState();
        const plan = Plan.restore({
            ...data,
            steps: data.steps.filter((step) => step.key !== 'photo_shoot' && step.key !== 'stats_reviewed'),
        });
        const custom = plan.addStep(newId<'PlanStep'>(), 'Vinyl test pressing', 'production', -90, NOW).id();
        plan.setStepStatus(stepOf(plan, 'spotify_pitch').id(), 'done', NOW);
        expect(plan.restoreTemplateSteps(PlanTemplates.for('ep'), LATER)).toBe(2);
        expect(plan.steps()).toHaveLength(29);
        expect([stepOf(plan, 'photo_shoot').createdAt(), stepOf(plan, 'photo_shoot').offsetDays()]).toEqual([LATER, -84]);
        expect(stepOf(plan, 'spotify_pitch').status()).toBe('done');
        expect(plan.stepById(custom).title()).toBe('Vinyl test pressing');
        expect(plan.restoreTemplateSteps(PlanTemplates.for('ep'), LATER)).toBe(0);
        expect(plan.steps()).toHaveLength(29);
    });
});
