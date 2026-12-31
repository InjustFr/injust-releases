import { beforeEach, describe, expect, it } from 'vitest';
import { deferred, fakeBridge, Refusal, type FakeBridge } from '../testing/fakeBridge';
import { inSetup } from '../testing/inSetup';
import { usePostActions, useShootPreview } from './usePostActions';
import { usePublishingPage } from './usePublishingPage';
import { useToast } from './useToast';

let bridge: FakeBridge;
const toasts = () => useToast().toasts;

beforeEach(() => {
    toasts().splice(0);
    bridge = fakeBridge();
});

describe('usePublishingPage', () => {
    it('reads each channel once, once more after a change, and shows only the failure of the plan', async () => {
        const channels = ['show-publishing', 'list-songs', 'list-releases', 'show-stats', 'show-footage'];
        for (const channel of channels) {
            bridge.answers[channel] = () => new Refusal('read.failed');
        }
        await inSetup(() => usePublishingPage());
        await new Promise((resolve) => setTimeout(resolve));
        expect(bridge.sent.map(([channel]) => channel)).toEqual(channels);
        expect(toasts()).toHaveLength(1);
        bridge.sent.splice(0);
        await bridge.api.change('set-step-status', { stepId: 'step', status: 'done' });
        expect(bridge.sent.map(([channel]) => channel)).toEqual(['set-step-status', ...channels]);
    });
});

describe('useShootPreview', () => {
    it('shows only the preview of the last day, without the error of an earlier one', async () => {
        const slow = deferred();
        const last = { videos: [], size: 2 };
        bridge.answers['preview-shoot'] = (request) => ((request as { day: string }).day === '2027-01-01' ? slow.promise : last);
        const shoot = await inSetup(() => useShootPreview());
        const arrived: unknown[] = [];
        const first = shoot.load('2027-01-01', 'series', (found) => arrived.push(found));
        await shoot.load('2027-01-02', 'series', (found) => arrived.push(found));
        slow.resolve(new Refusal('day.refused'));
        await first;
        expect(arrived).toEqual([last]);
        expect([shoot.preview.value, shoot.error.value]).toEqual([last, null]);
        expect(bridge.of('preview-shoot')[1]).toEqual({ day: '2027-01-02', seriesId: 'series' });
    });
});

describe('usePostActions.setStepStatus', () => {
    const step = { id: 'step', status: 'in_progress' as const };

    it('ticks with one command and undoes to the previous status with one', async () => {
        const actions = await inSetup(() => usePostActions());
        await actions.setStepStatus(step, 'done', 'Marked Shoot as done.');
        expect(toasts().map((toast) => toast.message)).toEqual(['Marked Shoot as done.']);
        expect(bridge.sent).toEqual([['set-step-status', { stepId: 'step', status: 'done' }]]);
        bridge.sent.splice(0);
        await toasts()[0]?.action?.run();
        expect(bridge.sent).toEqual([['set-step-status', { stepId: 'step', status: 'in_progress' }]]);
    });

    it('says nothing on untick and shows a refusal', async () => {
        const actions = await inSetup(() => usePostActions());
        await actions.setStepStatus(step, 'todo', 'Shoot');
        expect(toasts()).toEqual([]);
        bridge.answers['set-step-status'] = () => new Refusal('step.gone');
        await actions.setStepStatus(step, 'done', 'Shoot');
        expect(toasts()).toMatchObject([{ type: 'error', message: 'Refused' }]);
    });
});
