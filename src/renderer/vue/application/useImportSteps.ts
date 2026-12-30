import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ImportCandidateView, ImportPreviewView, ImportReportView, LibraryRootView } from '../../../contract/views';
import { defaultImportRoot, defaultSelection, selectedNames } from '../domain/library/importGroups';
import { useApi } from './useApi';
import { forgetFreshSongs, rememberFreshSongs, useImportWizard } from './useImportWizard';
import { rememberFreshLinks } from './useLinkFiles';
import { useToast } from './useToast';

export type ImportPhase = 'choose' | 'scanning' | 'preview' | 'failed' | 'importing' | 'report';

export function useImportSteps() {
    const { t } = useI18n();
    const api = useApi();
    const toast = useToast();
    const wizard = useImportWizard();

    const phase = ref<ImportPhase>('choose');
    const roots = ref<LibraryRootView[]>([]);
    const trail = ref<string[]>([]);
    const preview = ref<ImportPreviewView | null>(null);
    const selection = ref(new Set<string>());
    const report = ref<ImportReportView | null>(null);
    const failure = ref<string | null>(null);
    const undone = ref(false);
    let run = 0;

    const folder = computed(() => trail.value.at(-1) ?? null);
    const chosen = computed(() => selectedNames(preview.value?.candidates ?? [], selection.value));

    const fail = (error: unknown): string => (error instanceof Error && error.message !== '' ? error.message : t('common.unexpected'));

    async function start(): Promise<void> {
        run += 1;
        const current = run;
        phase.value = 'choose';
        preview.value = null;
        report.value = null;
        failure.value = null;
        undone.value = false;
        trail.value = [];
        try {
            roots.value = (await api.get('show-library', {})).roots;
        } catch {
            roots.value = [];
        }
        if (current !== run) {
            return;
        }
        const first = wizard.state.folder ?? defaultImportRoot(roots.value)?.path ?? null;
        if (first !== null) {
            trail.value = [first];
            await scan(first);
        }
    }

    async function scan(path: string): Promise<void> {
        const current = run;
        phase.value = 'scanning';
        failure.value = null;
        try {
            const found = await api.get('preview-song-folder-import', { folder: path });
            if (current !== run) {
                return;
            }
            preview.value = found;
            selection.value = defaultSelection(found.candidates);
            phase.value = 'preview';
        } catch (error) {
            if (current === run) {
                failure.value = fail(error);
                phase.value = 'failed';
            }
        }
    }

    async function chooseFolder(): Promise<void> {
        try {
            const picked = await api.act('choose-paths', { purpose: 'import-folder' });
            const path = picked.paths[0];
            if (picked.canceled || path === undefined) {
                return;
            }
            trail.value = [path];
            await scan(path);
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    function openCollection(candidate: ImportCandidateView): void {
        trail.value = [...trail.value, candidate.path];
        void scan(candidate.path);
    }

    function back(): void {
        trail.value = trail.value.slice(0, -1);
        const previous = trail.value.at(-1);
        if (previous !== undefined) {
            void scan(previous);
        }
    }

    function setSelected(candidate: ImportCandidateView, value: boolean): void {
        const next = new Set(selection.value);
        if (value) {
            next.add(candidate.name);
        } else {
            next.delete(candidate.name);
        }
        selection.value = next;
    }

    function allSelected(candidates: readonly ImportCandidateView[]): boolean {
        return candidates.every((candidate) => selection.value.has(candidate.name));
    }

    function toggleGroup(candidates: readonly ImportCandidateView[]): void {
        const next = new Set(selection.value);
        const select = !allSelected(candidates);
        for (const candidate of candidates) {
            if (select) {
                next.add(candidate.name);
            } else {
                next.delete(candidate.name);
            }
        }
        selection.value = next;
    }

    async function submit(): Promise<void> {
        const path = folder.value;
        if (path === null || chosen.value.length === 0 || phase.value !== 'preview') {
            return;
        }
        phase.value = 'importing';
        try {
            const done = await api.change('import-song-folders', { folder: path, names: chosen.value });
            report.value = done;
            rememberFreshSongs(done.songIds);
            rememberFreshLinks(done.linkIds);
            phase.value = 'report';
            toast.success(
                t('importer.toast.text', {
                    songs: t('importer.toast.songs', { n: done.created }, done.created),
                    files: t('importer.toast.files', { n: done.linksAdded }, done.linksAdded),
                }),
                done.songIds.length + done.linkIds.length > 0 ? { label: t('common.undo'), run: undo } : null,
            );
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
            phase.value = 'preview';
        }
    }

    async function undo(): Promise<void> {
        const done = report.value;
        if (done === null || undone.value) {
            return;
        }
        undone.value = true;
        try {
            await api.change('undo-song-folder-import', { songIds: done.songIds, linkIds: done.linkIds });
            forgetFreshSongs(done.songIds);
            wizard.close();
            toast.success(t('importer.undone', { n: done.songIds.length }, done.songIds.length));
        } catch (error) {
            undone.value = false;
            toast.failure(error, t('common.unexpected'));
        }
    }

    return {
        phase,
        roots,
        trail,
        preview,
        selection,
        report,
        failure,
        undone,
        folder,
        chosen,
        start,
        chooseFolder,
        openCollection,
        back,
        setSelected,
        allSelected,
        toggleGroup,
        submit,
        undo,
    };
}
