import { describe, expect, it } from 'vitest';
import { Plan } from '../../../../src/main/Domain/Planning/Plan';
import { PlanTemplates } from '../../../../src/main/Domain/Planning/Template/PlanTemplates';
import { StepCatalogue } from '../../../../src/main/Domain/Planning/Template/StepCatalogue';
import { StepKey } from '../../../../src/main/Domain/Planning/Template/StepKey';
import { newId } from '../../../../src/main/Domain/Shared/Id';
import { LATER, NOW } from '../../../support/SongFixtures';
import { day, newRelease, planOf, stepOf } from '../../../support/ReleaseFixtures';

const NEW_KEYS: readonly StepKey[] = [
    StepKey.ShotListReady,
    StepKey.VideoShoot,
    StepKey.SpotifyClipsAdded,
    StepKey.ReleaseWeekReady,
    StepKey.OfficialSoundLive,
    StepKey.LyricsSynced,
    StepKey.PostReleaseShoot,
    StepKey.SecondBatchEdited,
    StepKey.PromoCheckpoint,
];

const NONE: ReadonlySet<StepKey> = new Set();

function oldPlan(type: 'single' | 'ep' | 'album'): Plan {
    const data = planOf(newRelease('Old plan', type, '2027-07-30')).toState();
    const dropped = new Set<StepKey | null>([...NEW_KEYS, ...(type === 'single' ? [StepKey.PhotoShoot] : [])]);
    return Plan.restore({ ...data, steps: data.steps.filter((step) => !dropped.has(step.key)) });
}

describe('Restore template steps (P7)', () => {
    it('generates the whole template on an empty plan', () => {
        const plan = Plan.empty(newId<'Release'>());
        expect(plan.restoreTemplateSteps(PlanTemplates.for('album'), NONE, LATER)).toBe(33);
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
        expect(plan.restoreTemplateSteps(PlanTemplates.for('ep'), NONE, LATER)).toBe(2);
        expect(plan.steps()).toHaveLength(33);
        expect([stepOf(plan, 'photo_shoot').createdAt(), stepOf(plan, 'photo_shoot').offsetDays()]).toEqual([LATER, -84]);
        expect(stepOf(plan, 'spotify_pitch').status()).toBe('done');
        expect(plan.stepById(custom).title()).toBe('Vinyl test pressing');
        expect(plan.restoreTemplateSteps(PlanTemplates.for('ep'), NONE, LATER)).toBe(0);
        expect(plan.steps()).toHaveLength(33);
    });

    it('adds the keys of its skip list skipped, with their completion time, and ignores skipped keys already there', () => {
        const plan = oldPlan('single');
        plan.setStepStatus(stepOf(plan, 'cover_reveal').id(), 'in_progress', NOW);
        const skip = new Set<StepKey>([StepKey.PhotoShoot, StepKey.ShotListReady, StepKey.CoverReveal]);
        expect(plan.restoreTemplateSteps(PlanTemplates.for('single'), skip, LATER)).toBe(6);
        expect([stepOf(plan, 'photo_shoot').status(), stepOf(plan, 'photo_shoot').completedAt()]).toEqual(['skipped', LATER]);
        expect(plan.step('shot_list_ready')).toBeNull();
        expect([stepOf(plan, 'release_week_ready').status(), stepOf(plan, 'release_week_ready').completedAt()]).toEqual(['todo', null]);
        expect(stepOf(plan, 'cover_reveal').status()).toBe('in_progress');
    });

    it('never touches the steps already in the plan', () => {
        const plan = oldPlan('ep');
        const press = stepOf(plan, 'press_kit_updated').id();
        plan.moveStep(press, day('2027-06-30'), day('2027-07-30'));
        plan.pinStep(stepOf(plan, 'artwork_ready').id(), day('2027-06-14'), day('2027-07-30'));
        plan.editStep(stepOf(plan, 'spotify_pitch').id(), 'Pitch it', 'Notes');
        plan.setStepStatus(stepOf(plan, 'visual_brief').id(), 'skipped', NOW);
        const before = plan.steps().map((step) => step.toState());
        plan.restoreTemplateSteps(PlanTemplates.for('ep'), new Set(NEW_KEYS), LATER);
        for (const state of before) {
            expect(plan.stepById(state.id).toState()).toEqual(state);
        }
    });

    it('places the new steps at their catalogue positions, before the custom steps', () => {
        const plan = oldPlan('album');
        const custom = plan.addStep(newId<'PlanStep'>(), 'Lyric video', 'promotion', 10, NOW);
        expect(custom.position()).toBe(38);
        plan.restoreTemplateSteps(PlanTemplates.for('album'), NONE, LATER);
        for (const step of plan.steps()) {
            const key = step.key();
            if (key !== null) {
                expect(step.position(), key).toBe(StepCatalogue.entry(key).position);
            }
        }
        expect(plan.steps().at(-1)?.id()).toBe(custom.id());
    });
});

describe('New template steps (P14)', () => {
    it('lists nothing for an empty plan or a plan made from the current template', () => {
        expect(Plan.empty(newId<'Release'>()).newTemplateSteps(PlanTemplates.for('single'))).toEqual([]);
        expect(planOf(newRelease('New', 'album', '2027-07-30')).newTemplateSteps(PlanTemplates.for('album'))).toEqual([]);
    });

    it('lists 6 keys for a plan of a single made before the shoots, 5 for an EP or album, never the video steps', () => {
        expect(
            oldPlan('single')
                .newTemplateSteps(PlanTemplates.for('single'))
                .map((step) => step.key),
        ).toEqual([
            StepKey.PhotoShoot,
            StepKey.SpotifyClipsAdded,
            StepKey.ReleaseWeekReady,
            StepKey.OfficialSoundLive,
            StepKey.LyricsSynced,
            StepKey.PromoCheckpoint,
        ]);
        expect(oldPlan('ep').newTemplateSteps(PlanTemplates.for('ep'))).toHaveLength(5);
        expect(oldPlan('album').newTemplateSteps(PlanTemplates.for('album'))).toHaveLength(5);
    });

    it('lists nothing once restored', () => {
        const plan = oldPlan('single');
        plan.restoreTemplateSteps(PlanTemplates.for('single'), new Set([StepKey.PhotoShoot]), LATER);
        expect(plan.newTemplateSteps(PlanTemplates.for('single'))).toEqual([]);
    });
});
