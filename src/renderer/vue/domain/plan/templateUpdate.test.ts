import { describe, expect, it } from 'vitest';
import type { TemplateUpdateStepView } from '../../../../contract/views';
import { initialTicks, skippedKeys, templateUpdateCounts } from './templateUpdate';

const step = (templateKey: string, offsetDays: number, deadline: string | null, past: boolean): TemplateUpdateStepView => ({
    templateKey,
    phase: 'visuals',
    offsetDays,
    deadline,
    past,
});

const STEPS = [
    step('shot_list_ready', -42, '2027-06-18', true),
    step('photo_shoot', -35, '2027-06-25', true),
    step('video_shoot', -35, '2027-06-25', true),
    step('spotify_clips_added', -7, '2027-07-23', false),
    step('promo_checkpoint', 84, '2027-10-22', false),
];

describe('the new template steps dialog (P14)', () => {
    it('ticks the steps due today or later and leaves the past ones unticked', () => {
        expect(initialTicks(STEPS)).toEqual({
            shot_list_ready: false,
            photo_shoot: false,
            video_shoot: false,
            spotify_clips_added: true,
            promo_checkpoint: true,
        });
    });

    it('ticks every step of a plan without a release date', () => {
        const undated = STEPS.map((entry) => ({ ...entry, deadline: null, past: false }));
        expect(Object.values(initialTicks(undated)).every(Boolean)).toBe(true);
    });

    it('counts the steps to do and to skip, and sends the unticked keys as the skip list', () => {
        const ticks = { ...initialTicks(STEPS), video_shoot: true };
        expect(templateUpdateCounts(STEPS, ticks)).toEqual({ todo: 3, skipped: 2 });
        expect(skippedKeys(STEPS, ticks)).toEqual(['shot_list_ready', 'photo_shoot']);
        expect(skippedKeys(STEPS, {})).toEqual(['shot_list_ready', 'photo_shoot', 'video_shoot']);
    });
});
