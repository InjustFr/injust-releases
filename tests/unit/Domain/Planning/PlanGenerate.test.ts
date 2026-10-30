import { describe, expect, it } from 'vitest';
import { RELEASE_TYPES } from '../../../../src/main/Domain/Catalog/ReleaseType';
import { Plan } from '../../../../src/main/Domain/Planning/Plan';
import { PlanTemplates } from '../../../../src/main/Domain/Planning/Template/PlanTemplates';
import { StepCatalogue } from '../../../../src/main/Domain/Planning/Template/StepCatalogue';
import { SHOOT_KEYS } from '../../../../src/main/Domain/Planning/Template/ShootKeys';
import { STEP_KEYS, type StepKey } from '../../../../src/main/Domain/Planning/Template/StepKey';
import { newId } from '../../../../src/main/Domain/Shared/Id';
import { LEGACY_VIDEO_STEPS } from '../../../support/LegacyVideoSteps';
import { NOW } from '../../../support/SongFixtures';

const releaseId = newId<'Release'>();
const UNPLANNED_KEYS = ['shot_list_ready', 'video_shoot', 'spotify_clips_added', 'post_release_shoot', 'second_batch_edited'] as const;

describe('Plan generation (P1)', () => {
    it.each([
        ['single', 29],
        ['ep', 31],
        ['album', 32],
    ] as const)('generates the %s template with %i steps, all to do', (type, count) => {
        const plan = Plan.generate(releaseId, PlanTemplates.for(type), NOW);
        expect(plan.steps()).toHaveLength(count);
        expect(plan.steps().every((step) => step.status() === 'todo' && !step.isMoved() && step.pinnedOn() === null)).toBe(true);
        expect(plan.steps().map((step) => step.createdAt())).toEqual(Array.from({ length: count }, () => NOW));
        expect(plan.releaseId()).toBe(releaseId);
    });

    it('keeps the catalogue order and positions', () => {
        for (const type of RELEASE_TYPES) {
            const steps = Plan.generate(releaseId, PlanTemplates.for(type), NOW).steps();
            const keys = steps.map((step) => step.key());
            expect(keys).toEqual(STEP_KEYS.filter((key) => keys.includes(key)));
            expect(steps.map((step) => step.position())).toEqual(steps.map((step) => STEP_KEYS.indexOf(step.key() ?? 'mix_approved')));
        }
    });

    it('leaves the single slots and the tracklist out of the single template, and the second slot out of the EP', () => {
        const keys = (type: 'single' | 'ep' | 'album') =>
            PlanTemplates.for(type)
                .steps()
                .map((step) => step.key);
        expect(STEP_KEYS.filter((key) => !keys('single').includes(key))).toEqual([
            'lead_single_out',
            'second_single_out',
            'teasers_ready',
            'tracklist_reveal',
            ...UNPLANNED_KEYS,
        ]);
        expect(STEP_KEYS.filter((key) => !keys('ep').includes(key))).toEqual(['second_single_out', 'teasers_ready', ...UNPLANNED_KEYS]);
        expect(STEP_KEYS.filter((key) => !keys('album').includes(key))).toEqual(['teasers_ready', ...UNPLANNED_KEYS]);
        for (const type of RELEASE_TYPES) {
            expect(keys(type)).toEqual(expect.arrayContaining(['canvas_uploaded', 'youtube_checked', 'media_outreach']));
        }
    });

    it('takes phases and gates from the catalogue and offsets from the template', () => {
        const ep = PlanTemplates.for('ep');
        expect(ep.step('mix_approved')).toEqual({
            key: 'mix_approved',
            phase: 'production',
            offsetDays: -70,
            position: 0,
            gate: { kind: 'stage', stage: 'mixing' },
        });
        expect(ep.step('lead_single_out')).toMatchObject({ phase: 'promotion', offsetDays: -49, gate: { kind: 'single', rank: 1 } });
        expect(PlanTemplates.for('album').step('second_single_out')).toMatchObject({ offsetDays: -35, gate: { kind: 'single', rank: 2 } });
        expect(PlanTemplates.for('single').step('distribution_submitted')).toMatchObject({
            phase: 'distribution',
            offsetDays: -35,
            gate: null,
        });
        expect(ep.step('second_single_out')).toBeNull();
        expect(
            StepCatalogue.entries()
                .filter((entry) => entry.gate !== null)
                .map((entry) => entry.key),
        ).toEqual(['mix_approved', 'master_delivered', 'lead_single_out', 'second_single_out']);
    });

    it('H1 appends the nine shoot and video keys at positions 29 to 37, without gates, and plans only the photo shoot', () => {
        const added = StepCatalogue.entries().slice(29);
        expect(added.map((entry) => [entry.key, entry.position, entry.phase, entry.gate])).toEqual([
            ['shot_list_ready', 29, 'visuals', null],
            ['video_shoot', 30, 'visuals', null],
            ['spotify_clips_added', 31, 'release', null],
            ['release_week_ready', 32, 'release', null],
            ['official_sound_live', 33, 'release', null],
            ['lyrics_synced', 34, 'release', null],
            ['post_release_shoot', 35, 'visuals', null],
            ['second_batch_edited', 36, 'promotion', null],
            ['promo_checkpoint', 37, 'review', null],
        ]);
        const offsets = (key: StepKey) => RELEASE_TYPES.map((type) => PlanTemplates.for(type).step(key)?.offsetDays ?? null);
        expect(offsets('photo_shoot')).toEqual([-35, -84, -98]);
        expect(offsets('promo_checkpoint')).toEqual([84, 84, 84]);
        expect(SHOOT_KEYS).toEqual(['photo_shoot', 'video_shoot', 'post_release_shoot']);
        for (const key of ['teasers_ready', ...UNPLANNED_KEYS] as const) {
            expect(offsets(key), key).toEqual([null, null, null]);
        }
        expect(LEGACY_VIDEO_STEPS.map((step) => [step.key, step.phase, step.position])).toEqual(
            LEGACY_VIDEO_STEPS.map((step) => {
                const entry = StepCatalogue.entry(step.key as StepKey);
                return [entry.key, entry.phase, entry.position];
            }),
        );
    });

    it('keeps every offset within −730..365', () => {
        for (const type of RELEASE_TYPES) {
            for (const step of PlanTemplates.for(type).steps()) {
                expect(step.offsetDays).toBeGreaterThanOrEqual(-730);
                expect(step.offsetDays).toBeLessThanOrEqual(365);
            }
        }
    });

    it('starts empty for the back catalogue and round-trips its state', () => {
        expect(Plan.empty(releaseId).steps()).toEqual([]);
        const plan = Plan.generate(releaseId, PlanTemplates.for('album'), NOW);
        expect(Plan.restore(plan.toState()).toState()).toEqual(plan.toState());
    });
});
