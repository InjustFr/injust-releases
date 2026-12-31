import type { Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { RequestOf } from '../../../contract/channels';
import type { DayString, PlanStepView, ReleaseDetailView, WorkStatus } from '../../../contract/views';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useDayFormat } from './useDayFormat';
import { useLinkFiles, useLinkPaths } from './useLinkFiles';
import { useSubmit, type Capture } from './useSubmit';
import { useToast } from './useToast';

export function useReleaseSteps(release: Ref<ReleaseDetailView | null>) {
    const api = useApi();
    const toast = useToast();
    const confirm = useConfirm();
    const format = useDayFormat();
    const linkPaths = useLinkPaths();
    const linkFiles = useLinkFiles();
    const { t } = useI18n();
    const { fail, submit } = useSubmit();

    const stepTitle = (step: Pick<PlanStepView, 'title' | 'templateKey'>): string =>
        step.title ?? t(`steps.${step.templateKey ?? ''}.title`);
    const stepById = (id: string | null): PlanStepView | null => release.value?.plan.steps.find((step) => step.id === id) ?? null;

    const titleIn = (view: ReleaseDetailView, stepId: string): string =>
        view.plan.steps.filter((step) => step.id === stepId).map(stepTitle)[0] ?? '';

    async function setStepStatus(step: PlanStepView, status: WorkStatus): Promise<void> {
        try {
            await api.change('set-step-status', { stepId: step.id, status });
        } catch (error) {
            fail(error);
        }
    }

    async function pinStep(step: PlanStepView): Promise<void> {
        if (step.deadline === null) {
            return;
        }
        try {
            await api.change('pin-plan-step', { stepId: step.id, on: step.deadline });
            toast.success(t('plan.pinnedToast', { step: stepTitle(step), dayYear: format.value.dayYear(step.deadline) }));
        } catch (error) {
            fail(error);
        }
    }

    async function unpinStep(step: PlanStepView): Promise<void> {
        try {
            await api.change('pin-plan-step', { stepId: step.id, on: null });
            toast.success(t('plan.unpinnedToast', { step: stepTitle(step) }));
        } catch (error) {
            fail(error);
        }
    }

    async function restoreStep(step: PlanStepView, releaseId: string): Promise<void> {
        await api.change('add-plan-step', {
            releaseId,
            title: stepTitle(step),
            phase: step.phase,
            offsetDays: step.offsetDays,
            deadline: null,
            pinnedOn: step.pinnedOn,
            notes: step.notes,
            status: step.status,
        });
    }

    async function deleteStep(step: PlanStepView): Promise<void> {
        const current = release.value;
        if (current === null || !step.deletable) {
            return;
        }
        const confirmed = await confirm.ask({
            title: t('confirm.deleteStep.title', { title: stepTitle(step) }),
            body: null,
            action: t('confirm.deleteStep.action'),
            danger: true,
        });
        if (!confirmed) {
            return;
        }
        try {
            await api.change('delete-plan-step', { stepId: step.id });
            toast.success(t('plan.edit.deleted'), {
                label: t('common.undo'),
                run: () => restoreStep(step, current.id).catch(fail),
            });
        } catch (error) {
            fail(error);
        }
    }

    async function linkToStep(step: PlanStepView, paths?: string[]): Promise<void> {
        if (paths === undefined) {
            await linkFiles({ type: 'plan_step', id: step.id }, stepTitle(step));
        } else {
            await linkPaths({ type: 'plan_step', id: step.id }, stepTitle(step), paths);
        }
    }

    async function catchUp(status: 'done' | 'skipped'): Promise<void> {
        const current = release.value;
        if (current === null) {
            return;
        }
        const n = current.plan.overdueCount;
        const key = status === 'done' ? 'catchUpDone' : 'catchUpSkip';
        const confirmed = await confirm.ask({
            title: t(`confirm.${key}.title`, { n }),
            body: t(`confirm.${key}.body`),
            action: t(`confirm.${key}.action`, { n }),
            danger: false,
        });
        if (!confirmed) {
            return;
        }
        try {
            const updated = await api.change('catch-up-plan', { releaseId: current.id, status });
            const closed = Math.max(0, n - updated.plan.overdueCount);
            toast.success(t(status === 'done' ? 'release.catchUp.doneToast' : 'release.catchUp.skipToast', { n: closed }));
        } catch (error) {
            fail(error);
        }
    }

    async function restoreTemplate(): Promise<void> {
        const current = release.value;
        if (current === null) {
            return;
        }
        try {
            const updated = await api.change('restore-template-steps', { releaseId: current.id });
            const added = updated.plan.steps.length - current.plan.steps.length;
            if (added > 0) {
                toast.success(t('plan.restored', { n: added }));
            } else {
                toast.info(t('plan.restoredNone'));
            }
        } catch (error) {
            fail(error);
        }
    }

    async function addStep(
        step: Omit<RequestOf<'add-plan-step'>, 'releaseId'> & { title: string },
        pinOn: DayString | null,
        capture: Capture,
    ): Promise<boolean> {
        const current = release.value;
        if (current === null) {
            return false;
        }
        const before = new Set(current.plan.steps.map((entry) => entry.id));
        return submit(capture, async () => {
            const added = await api.change('add-plan-step', { releaseId: current.id, ...step });
            const created = added.plan.steps.find((entry) => !before.has(entry.id));
            if (created !== undefined && pinOn !== null) {
                await api.change('pin-plan-step', { stepId: created.id, on: pinOn });
            }
            toast.success(t('plan.add.done', { title: step.title.trim() }));
        });
    }

    const editStep = (change: RequestOf<'edit-plan-step'>, capture: Capture): Promise<boolean> =>
        submit(capture, async () => {
            const updated = await api.change('edit-plan-step', change);
            toast.success(t('plan.edit.saved', { title: titleIn(updated, change.stepId) }));
        });

    const moveStep = (stepId: string, deadline: DayString, capture: Capture): Promise<boolean> =>
        submit(capture, async () => {
            const updated = await api.change('move-plan-step', { stepId, deadline });
            toast.success(t('plan.move.done', { step: titleIn(updated, stepId), dayYear: format.value.dayYear(deadline) }));
        });

    async function updateTemplate(skip: string[], n: number, todo: number): Promise<boolean> {
        const current = release.value;
        if (current === null) {
            return false;
        }
        return submit(
            () => false,
            async () => {
                await api.change('restore-template-steps', { releaseId: current.id, skip });
                toast.success(t('plan.templateUpdate.toast', { n, todo }));
            },
        );
    }

    return {
        stepTitle,
        stepById,
        setStepStatus,
        pinStep,
        unpinStep,
        deleteStep,
        linkToStep,
        addStep,
        editStep,
        moveStep,
        updateTemplate,
        catchUp,
        restoreTemplate,
    };
}
