import { beforeEach, describe, expect, it } from 'vitest';
import { ref } from 'vue';
import type { PlanStepView, ReleaseDetailView } from '../../../contract/views';
import { inSetup } from '../testing/inSetup';
import { installApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useReleaseSteps } from './useReleaseSteps';
import { useToast } from './useToast';

const step = {
    id: 'step',
    title: 'Teaser',
    templateKey: null,
    phase: 'promotion',
    offsetDays: -14,
    deadline: '2027-09-03',
    pinnedOn: '2027-09-03',
    notes: 'With the cat',
    status: 'in_progress',
    deletable: true,
} as unknown as PlanStepView;

const releaseWith = (steps: PlanStepView[]): ReleaseDetailView => ({ id: 'ep', plan: { steps } }) as unknown as ReleaseDetailView;

let sent: [string, unknown][] = [];
let refused: string[] = [];

beforeEach(() => {
    sent = [];
    refused = [];
    const toast = useToast();
    toast.toasts.splice(0);
    installApi(
        {
            invoke: ((channel: string, request: unknown) => {
                sent.push([channel, request]);
                return Promise.resolve(
                    refused.includes(channel)
                        ? { ok: false, error: { type: 'step.needs_release_date', params: {}, violations: [] } }
                        : { ok: true, data: releaseWith([{ ...step, id: 'new' }]) },
                );
            }) as never,
        },
        { t: () => 'Refused', te: () => true, day: (iso) => iso },
    );
});

async function deleteThenUndo(refuseUndo: boolean): Promise<void> {
    const steps = await inSetup(() => useReleaseSteps(ref(releaseWith([step]))));
    const deleting = steps.deleteStep(step);
    useConfirm().settle(true);
    await deleting;
    sent = [];
    refused = refuseUndo ? ['add-plan-step'] : [];
    await useToast().toasts[0]?.action?.run();
}

describe('useReleaseSteps', () => {
    it('undoes a deleted step with one command that keeps its day, status and notes', async () => {
        await deleteThenUndo(false);
        expect(sent).toEqual([
            [
                'add-plan-step',
                {
                    releaseId: 'ep',
                    title: 'Teaser',
                    phase: 'promotion',
                    offsetDays: -14,
                    deadline: null,
                    pinnedOn: '2027-09-03',
                    notes: 'With the cat',
                    status: 'in_progress',
                },
            ],
        ]);
    });

    it('shows the error of a refused undo and sends nothing else', async () => {
        await deleteThenUndo(true);
        expect(sent.map(([channel]) => channel)).toEqual(['add-plan-step']);
        expect(useToast().toasts.at(-1)).toMatchObject({ type: 'error', message: 'Refused' });
    });

    it('keeps the added step and reports the refusal when pinning it fails', async () => {
        const steps = await inSetup(() => useReleaseSteps(ref(releaseWith([]))));
        refused = ['pin-plan-step'];
        const captured: unknown[] = [];
        const done = await steps.addStep(
            { title: 'Teaser', phase: 'promotion', offsetDays: null, deadline: '2027-09-03' },
            '2027-09-03',
            (error) => captured.push(error) > 0,
        );
        expect(done).toBe(false);
        expect(sent.map(([channel]) => channel)).toEqual(['add-plan-step', 'pin-plan-step']);
        expect(sent[1]?.[1]).toEqual({ stepId: 'new', on: '2027-09-03' });
        expect(captured).toHaveLength(1);
        expect(useToast().toasts).toHaveLength(0);
    });
});
