import { computed, inject, provide, reactive, ref, type ComputedRef, type InjectionKey, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type { DayString, PlanStepView, ReleaseDetailView, TrackView, WorkStatus } from '../../../contract/views';
import { restored } from '../ui/reorder';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useDayFormat } from './useDayFormat';
import { useChoosePaths, useLinkFiles, useLinkPaths } from './useLinkFiles';
import { useToast } from './useToast';
import { isCoverKind } from '../files/kinds';

export interface ReleasePageDialogs {
    promoting: TrackView | null;
    attaching: boolean;
    addingStep: boolean;
    editingStep: string | null;
    movingStep: string | null;
}

const noticed = reactive(new Set<string>());

export interface ReleasePage {
    release: Ref<ReleaseDetailView | null>;
    composeRequests: Ref<number>;
    today: ComputedRef<DayString>;
    dialogs: ReleasePageDialogs;
    p13Shown: ComputedRef<boolean>;
    stepTitle(step: Pick<PlanStepView, 'title' | 'templateKey'>): string;
    stepById(id: string | null): PlanStepView | null;
    setStepStatus(step: PlanStepView, status: WorkStatus): Promise<void>;
    pinStep(step: PlanStepView): Promise<void>;
    unpinStep(step: PlanStepView): Promise<void>;
    deleteStep(step: PlanStepView): Promise<void>;
    linkToStep(step: PlanStepView, paths?: string[]): Promise<void>;
    linkToRelease(paths?: string[]): Promise<void>;
    linkArtwork(paths?: string[]): Promise<void>;
    reorderTracks(songIds: string[]): Promise<boolean>;
    removeTrack(track: TrackView): Promise<void>;
    addTrack(songId: string, title: string): Promise<boolean>;
    addNewSong(title: string): Promise<boolean>;
    openSingle(track: TrackView): void;
    catchUp(status: 'done' | 'skipped'): Promise<void>;
    restoreTemplate(): Promise<void>;
    detach(): Promise<void>;
    noticeTracklist(): void;
}

const KEY: InjectionKey<ReleasePage> = Symbol('release-page');

export function provideReleasePage(release: Ref<ReleaseDetailView | null>): ReleasePage {
    const api = useApi();
    const router = useRouter();
    const toast = useToast();
    const confirm = useConfirm();
    const format = useDayFormat();
    const choose = useChoosePaths();
    const linkPaths = useLinkPaths();
    const linkFiles = useLinkFiles();
    const { t } = useI18n();

    const dialogs = reactive<ReleasePageDialogs>({
        promoting: null,
        attaching: false,
        addingStep: false,
        editingStep: null,
        movingStep: null,
    });
    const today = computed(() => release.value?.today ?? '');
    const fail = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    const stepTitle = (step: Pick<PlanStepView, 'title' | 'templateKey'>): string =>
        step.title ?? t(`steps.${step.templateKey ?? ''}.title`);
    const stepById = (id: string | null): PlanStepView | null => release.value?.plan.steps.find((step) => step.id === id) ?? null;

    function noticeTracklist(): void {
        const current = release.value;
        if (current?.deliveredToDistributor === true) {
            noticed.add(current.id);
        }
    }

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
        const before = new Set(release.value?.plan.steps.map((entry) => entry.id) ?? []);
        const title = stepTitle(step);
        const added = await api.change('add-plan-step', {
            releaseId,
            title,
            phase: step.phase,
            offsetDays: step.offsetDays,
            deadline: null,
        });
        const created = added.plan.steps.find((entry) => !before.has(entry.id));
        if (created === undefined) {
            return;
        }
        if (step.pinnedOn !== null) {
            await api.change('pin-plan-step', { stepId: created.id, on: step.pinnedOn });
        }
        if (step.notes !== null) {
            await api.change('edit-plan-step', { stepId: created.id, title, notes: step.notes });
        }
        if (step.status !== 'todo') {
            await api.change('set-step-status', { stepId: created.id, status: step.status });
        }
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

    async function linkToRelease(paths?: string[]): Promise<void> {
        const current = release.value;
        if (current === null) {
            return;
        }
        if (paths === undefined) {
            await linkFiles({ type: 'release', id: current.id }, current.title);
        } else {
            await linkPaths({ type: 'release', id: current.id }, current.title, paths);
        }
    }

    async function linkArtwork(paths?: string[]): Promise<void> {
        const current = release.value;
        if (current === null) {
            return;
        }
        const chosen = paths ?? (await choose());
        if (chosen.length === 0) {
            return;
        }
        const result = await linkPaths({ type: 'release', id: current.id }, current.title, chosen);
        const image = result?.linked.find((link) => link.previewable && isCoverKind(link.kind));
        if (image === undefined) {
            return;
        }
        try {
            await api.change('choose-cover', { releaseId: current.id, linkId: image.id });
            toast.success(t('release.artwork.set'));
        } catch (error) {
            fail(error);
        }
    }

    async function reorderTracks(songIds: string[]): Promise<boolean> {
        const current = release.value;
        if (current === null) {
            return false;
        }
        noticeTracklist();
        try {
            await api.change('reorder-tracks', { releaseId: current.id, songIds });
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    function openSingle(track: TrackView): void {
        if (track.single !== null) {
            void router.push(`/releases/${track.single.id}`);
        }
    }

    async function removeTrack(track: TrackView): Promise<void> {
        const current = release.value;
        if (current === null) {
            return;
        }
        const single = track.single;
        if (single !== null) {
            toast.error(t('errors.track.is_a_single', { song: track.song.title, single: single.title }), {
                label: t('release.track.openSingle'),
                run: () => {
                    openSingle(track);
                },
            });
            return;
        }
        noticeTracklist();
        const previous = current.tracks.map((entry) => entry.song.id);
        try {
            await api.change('remove-track', { releaseId: current.id, songId: track.song.id });
            toast.success(t('release.track.removed', { song: track.song.title, release: current.title }), {
                label: t('common.undo'),
                run: async () => {
                    try {
                        const back = await api.change('add-track', { releaseId: current.id, songId: track.song.id });
                        const order = restored(
                            previous,
                            back.tracks.map((entry) => entry.song.id),
                        );
                        await api.change('reorder-tracks', { releaseId: current.id, songIds: order });
                    } catch (error) {
                        fail(error);
                    }
                },
            });
        } catch (error) {
            fail(error);
        }
    }

    async function addTrack(songId: string, title: string): Promise<boolean> {
        const current = release.value;
        if (current === null) {
            return false;
        }
        noticeTracklist();
        try {
            await api.change('add-track', { releaseId: current.id, songId });
            toast.success(t('release.combobox.added', { song: title, release: current.title }));
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    async function addNewSong(title: string): Promise<boolean> {
        const current = release.value;
        if (current === null) {
            return false;
        }
        noticeTracklist();
        try {
            await api.change('add-new-song-to-release', { releaseId: current.id, title });
            toast.success(t('release.combobox.added', { song: title, release: current.title }));
            return true;
        } catch (error) {
            fail(error);
            return false;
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

    async function detach(): Promise<void> {
        const current = release.value;
        const parent = current?.parent ?? null;
        if (current === null || parent === null) {
            return;
        }
        const confirmed = await confirm.ask({
            title: t('confirm.detach.title', { single: current.title, parent: parent.title }),
            body: t('confirm.detach.body', { parentType: t(`releases.noun.${parent.type}`) }),
            action: t('confirm.detach.action'),
            danger: false,
        });
        if (!confirmed) {
            return;
        }
        try {
            await api.change('detach-single', { id: current.id });
            toast.success(t('release.detached', { single: current.title }));
        } catch (error) {
            fail(error);
        }
    }

    const page: ReleasePage = {
        release,
        composeRequests: ref(0),
        today,
        dialogs,
        p13Shown: computed(() => release.value !== null && release.value.deliveredToDistributor && noticed.has(release.value.id)),
        stepTitle,
        stepById,
        setStepStatus,
        pinStep,
        unpinStep,
        deleteStep,
        linkToStep,
        linkToRelease,
        linkArtwork,
        reorderTracks,
        removeTrack,
        addTrack,
        addNewSong,
        openSingle,
        catchUp,
        restoreTemplate,
        detach,
        noticeTracklist,
    };
    provide(KEY, page);
    return page;
}

export function useOptionalReleasePage(): ReleasePage | null {
    return inject(KEY, null);
}

export function useReleasePage(): ReleasePage {
    const page = inject(KEY, null);
    if (page === null) {
        throw new Error('useReleasePage() is used outside a release page.');
    }
    return page;
}
