import { describe, expect, it } from 'vitest';
import { RELEASE_TYPES } from '../../../../src/main/Domain/Catalog/ReleaseType';
import { Plan } from '../../../../src/main/Domain/Planning/Plan';
import { PlanTemplates } from '../../../../src/main/Domain/Planning/Template/PlanTemplates';
import { StepCatalogue } from '../../../../src/main/Domain/Planning/Template/StepCatalogue';
import { STEP_KEYS } from '../../../../src/main/Domain/Planning/Template/StepKey';
import { newId } from '../../../../src/main/Domain/Shared/Id';
import { NOW } from '../../../support/SongFixtures';

const releaseId = newId<'Release'>();

describe('Plan generation (P1)', () => {
    it.each([
        ['single', 25],
        ['ep', 28],
        ['album', 29],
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

    it('leaves the single slots and the photo shoot out of the single template, and the second slot out of the EP', () => {
        const keys = (type: 'single' | 'ep' | 'album') =>
            PlanTemplates.for(type)
                .steps()
                .map((step) => step.key);
        expect(STEP_KEYS.filter((key) => !keys('single').includes(key))).toEqual([
            'photo_shoot',
            'lead_single_out',
            'second_single_out',
            'tracklist_reveal',
        ]);
        expect(STEP_KEYS.filter((key) => !keys('ep').includes(key))).toEqual(['second_single_out']);
        expect(keys('album')).toEqual(STEP_KEYS);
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

    it('keeps every offset within −730..365', () => {
        for (const type of RELEASE_TYPES) {
            for (const step of PlanTemplates.for(type).steps()) {
                expect(step.offsetDays).toBeGreaterThanOrEqual(-730);
                expect(step.offsetDays).toBeLessThanOrEqual(365);
            }
        }
    });

    it('starts empty for the back catalogue and round-trips its state', () => {
        expect(Plan.empty(releaseId).isEmpty()).toBe(true);
        const plan = Plan.generate(releaseId, PlanTemplates.for('album'), NOW);
        expect(Plan.restore(plan.toState()).toState()).toEqual(plan.toState());
    });
});
