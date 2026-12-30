import type { Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SongDetailView, StageView, WorkStatus } from '../../../contract/views';
import { ApiError } from '../domain/errors/ApiError';
import { moved } from '../domain/ui/reorder';
import { useApi } from './useApi';
import { useConfirm } from './useConfirm';
import { useToast } from './useToast';

const STAGE_ERRORS = new Set(['stage.lyrics_before_melody', 'stage.lyrics_done_before_melody']);

export function useSongStages(song: Ref<SongDetailView | null>, stageFilter: Ref<string | null>, stageErrors: Map<string, string>) {
    const api = useApi();
    const toast = useToast();
    const confirm = useConfirm();
    const { t } = useI18n();

    const fail = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    const stageTitle = (stage: Pick<StageView, 'key' | 'title'>): string => stage.title ?? t(`stages.${stage.key ?? ''}.title`);

    async function setStageStatus(stage: StageView, status: WorkStatus): Promise<void> {
        stageErrors.delete(stage.id);
        try {
            await api.change('set-stage-status', { stageId: stage.id, status });
        } catch (error) {
            if (error instanceof ApiError && STAGE_ERRORS.has(error.type)) {
                stageErrors.set(stage.id, error.message);
                return;
            }
            fail(error);
        }
    }

    async function renameStage(stage: StageView, title: string): Promise<boolean> {
        const wanted = title.trim().replace(/\s+/g, ' ');
        if (wanted === stageTitle(stage) || (wanted === '' && stage.key === null)) {
            return true;
        }
        try {
            await api.change('rename-stage', { stageId: stage.id, title: wanted === '' ? null : wanted });
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    async function addStage(title: string): Promise<boolean> {
        const current = song.value;
        const wanted = title.trim().replace(/\s+/g, ' ');
        if (current === null || wanted === '') {
            return false;
        }
        try {
            await api.change('add-stage', { songId: current.id, title: wanted, position: null });
            toast.success(t('song.stage.added', { stage: wanted }));
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    async function restoreStage(stage: StageView, songId: string): Promise<void> {
        await api.change('add-stage', {
            songId,
            title: stageTitle(stage),
            position: stage.position,
            status: stage.status,
            notes: stage.notes,
        });
    }

    async function removeStage(stage: StageView): Promise<void> {
        const current = song.value;
        if (current === null) {
            return;
        }
        const title = stageTitle(stage);
        const count = stage.files.length;
        const confirmed = await confirm.ask({
            title: t('confirm.removeStage.title', { stage: title }),
            body: t('confirm.removeStage.body', { n: count }, count),
            action: t('confirm.removeStage.action'),
            danger: true,
        });
        if (!confirmed) {
            return;
        }
        try {
            await api.change('remove-stage', { stageId: stage.id });
            if (stageFilter.value === stage.id) {
                stageFilter.value = null;
            }
            const message = count === 0 ? t('song.stage.removedEmpty', { stage: title }) : t('song.stage.removed', { stage: title });
            toast.success(
                message,
                stage.key === null && count === 0
                    ? { label: t('common.undo'), run: () => restoreStage(stage, current.id).catch(fail) }
                    : null,
            );
        } catch (error) {
            fail(error);
        }
    }

    async function reorderStages(ids: string[]): Promise<boolean> {
        const current = song.value;
        if (current === null) {
            return false;
        }
        try {
            await api.change('reorder-stages', { songId: current.id, stageIds: ids });
            return true;
        } catch (error) {
            fail(error);
            return false;
        }
    }

    async function moveStage(index: number, delta: -1 | 1): Promise<boolean> {
        const current = song.value;
        const ids =
            current === null
                ? null
                : moved(
                      current.stages.map((stage) => stage.id),
                      index,
                      delta,
                  );
        return ids === null ? false : reorderStages(ids);
    }

    return { stageTitle, setStageStatus, renameStage, addStage, removeStage, reorderStages, moveStage };
}
