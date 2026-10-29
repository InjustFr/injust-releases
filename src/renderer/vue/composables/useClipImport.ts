import { useI18n } from 'vue-i18n';
import type { FileLinkView } from '../../../contract/views';
import { useApi } from './useApi';
import { useFootageDialogs } from './useFootageDialogs';
import { useToast } from './useToast';

export interface ClipStepRef {
    id: string;
    title: string | null;
    templateKey: string | null;
}

const folderOf = (files: readonly FileLinkView[]): string | null =>
    files.find((file) => file.kind === 'folder' && !file.missing)?.absolutePath ?? null;

export function useClipImport() {
    const api = useApi();
    const toast = useToast();
    const dialogs = useFootageDialogs();
    const { t } = useI18n();

    const stepLabel = (step: ClipStepRef, release: string): string =>
        t('footage.target.step', { step: step.title ?? t(`steps.${step.templateKey ?? ''}.title`), release });

    function onStep(step: ClipStepRef & { files: readonly FileLinkView[] }, release: string): void {
        dialogs.importInto({ type: 'step', id: step.id }, stepLabel(step, release), folderOf(step.files));
    }

    async function onReleaseStep(releaseId: string, step: ClipStepRef, release: string): Promise<void> {
        try {
            const detail = await api.get('show-release', { id: releaseId });
            const files = detail.plan.steps.find((candidate) => candidate.id === step.id)?.files ?? [];
            dialogs.importInto({ type: 'step', id: step.id }, stepLabel(step, release), folderOf(files));
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    function onSong(song: { id: string; title: string }): void {
        dialogs.importInto({ type: 'song', id: song.id }, song.title, null);
    }

    function onShoot(shoot: { id: string; folder: { path: string; missing: boolean } | null }, label: string): void {
        const folder = shoot.folder === null || shoot.folder.missing ? null : shoot.folder.path;
        dialogs.importInto({ type: 'shoot', id: shoot.id }, label, folder);
    }

    return { stepLabel, onStep, onReleaseStep, onSong, onShoot };
}
