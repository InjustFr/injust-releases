import { describe, expect, it } from 'vitest';
import type { StepKey } from '../../../../src/main/Domain/Planning/Template/StepKey';
import { newId } from '../../../../src/main/Domain/Shared/Id';
import { LATER, NOW } from '../../../support/SongFixtures';
import { TODAY, day, newRelease, planOf, stepOf, withStep } from '../../../support/ReleaseFixtures';

describe('Catch up (P12)', () => {
    it('closes every open step that is not gated and is due before today, as done or skipped', () => {
        const ep = newRelease('Untitled EP', 'ep', '2026-11-13');
        const plan = withStep(withStep(planOf(ep), 'visual_brief', { status: 'done', completedAt: NOW }), 'photo_shoot', {
            status: 'skipped',
            completedAt: NOW,
        });
        const late = plan.addStep(newId<'PlanStep'>(), 'Rehearse the live set', 'promotion', -40, NOW).id();
        const dueToday = plan.addStep(newId<'PlanStep'>(), 'Book the release show', 'promotion', -36, NOW).id();
        expect(plan.catchUp('done', ep.releaseOn(), TODAY, LATER)).toBe(7);
        const status = (key: StepKey) => stepOf(plan, key).status();
        const closed: StepKey[] = [
            'instrumental_bounced',
            'artwork_ready',
            'metadata_ready',
            'distribution_submitted',
            'sacem_declared',
            'shot_list_ready',
        ];
        expect(closed.map(status)).toEqual(['done', 'done', 'done', 'done', 'done', 'done']);
        expect(stepOf(plan, 'sacem_declared').completedAt()).toEqual(LATER);
        expect([plan.stepById(late).status(), plan.stepById(dueToday).status()]).toEqual(['done', 'todo']);
        expect([status('visual_brief'), stepOf(plan, 'visual_brief').completedAt()]).toEqual(['done', NOW]);
        expect(status('photo_shoot')).toBe('skipped');
        expect([status('mix_approved'), status('master_delivered'), status('lead_single_out')]).toEqual(['todo', 'todo', 'todo']);
        expect([status('press_kit_updated'), status('spotify_pitch')]).toEqual(['todo', 'todo']);
        expect(plan.catchUp('done', ep.releaseOn(), TODAY, LATER)).toBe(0);
    });

    it('skips them when asked, steps in progress included', () => {
        const ep = newRelease('Untitled EP', 'ep', '2026-11-13');
        const plan = withStep(planOf(ep), 'artwork_ready', { status: 'in_progress' });
        expect(plan.catchUp('skipped', ep.releaseOn(), TODAY, LATER)).toBe(8);
        expect(stepOf(plan, 'artwork_ready').status()).toBe('skipped');
    });

    it('closes only the pinned late steps of an unscheduled release', () => {
        const ep = newRelease('Untitled EP', 'ep');
        const plan = withStep(withStep(planOf(ep), 'photo_shoot', { pinnedOn: day('2026-10-07'), moved: true }), 'visual_brief', {
            pinnedOn: day('2026-10-08'),
            moved: true,
        });
        expect(plan.catchUp('done', null, TODAY, LATER)).toBe(1);
        expect([stepOf(plan, 'photo_shoot').status(), stepOf(plan, 'visual_brief').status()]).toEqual(['done', 'todo']);
    });
});
