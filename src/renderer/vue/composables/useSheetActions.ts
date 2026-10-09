import { useI18n } from 'vue-i18n';
import type { DayString, SongRefView, WorkStatus } from '../../../contract/views';
import { useApi } from './useApi';
import { useToast } from './useToast';

const fileName = (path: string): string => path.slice(path.lastIndexOf('/') + 1);

export function useSheetActions() {
    const api = useApi();
    const toast = useToast();
    const { t } = useI18n();

    const fail = (error: unknown): void => {
        toast.failure(error, t('common.unexpected'));
    };

    async function declare(song: SongRefView, on: DayString | null, before: DayString | null): Promise<void> {
        await api.change('record-sacem-declaration', { songId: song.id, on });
        toast.success(t(on === null ? 'sheet.toast.undeclared' : 'sheet.toast.declared', { song: song.title }), {
            label: t('common.undo'),
            run: () =>
                api
                    .change('record-sacem-declaration', { songId: song.id, on: before })
                    .then(() => undefined)
                    .catch(fail),
        });
    }

    async function saveText(releaseId: string): Promise<void> {
        try {
            const saved = await api.act('save-release-sheet', { releaseId });
            if (!saved.canceled) {
                toast.success(t('sheet.toast.saved', { file: fileName(saved.file) }));
            }
        } catch (error) {
            fail(error);
        }
    }

    async function tickStep(step: { stepId: string; title: string; previous: WorkStatus }): Promise<void> {
        try {
            await api.change('set-step-status', { stepId: step.stepId, status: 'done' });
            toast.success(t('sheet.works.stepTicked', { step: step.title }), {
                label: t('common.undo'),
                run: () =>
                    api
                        .change('set-step-status', { stepId: step.stepId, status: step.previous })
                        .then(() => undefined)
                        .catch(fail),
            });
        } catch (error) {
            fail(error);
        }
    }

    return { declare, saveText, tickStep, fail };
}
