import { computed, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ClipImportPreviewView, ClipImportReportView } from '../../../contract/views';
import { importFiles, initialChoice, libraryRows, newRows, type ImportChoice } from '../domain/footage/importRows';
import { undoImport } from '../domain/footage/undo';
import { useApi } from './useApi';
import { useClipActions } from './useClipActions';
import { useFootageDialogs } from './useFootageDialogs';
import { rememberFreshLinks } from './useLinkFiles';
import { useToast } from './useToast';

export type ClipImportPhase = 'choose' | 'scanning' | 'preview' | 'failed' | 'importing' | 'report';

export function useClipImportSheet() {
    const { t } = useI18n();
    const api = useApi();
    const toast = useToast();
    const dialogs = useFootageDialogs();
    const actions = useClipActions();

    const phase = ref<ClipImportPhase>('choose');
    const folder = ref<string | null>(null);
    const preview = ref<ClipImportPreviewView | null>(null);
    const choice = ref<ImportChoice>({ selected: new Set(), tags: new Map() });
    const linkFolder = ref(true);
    const report = ref<ClipImportReportView | null>(null);
    const failure = ref<string | null>(null);
    const reportUndo = shallowRef<ReturnType<typeof importUndo> | null>(null);
    const undone = computed(() => reportUndo.value?.undone.value ?? false);
    let run = 0;

    const request = computed(() => dialogs.state.importing);
    const fresh = computed(() => newRows(preview.value?.rows ?? []));
    const known = computed(() => libraryRows(preview.value?.rows ?? []));
    const files = computed(() => importFiles(preview.value?.rows ?? [], choice.value));
    const offerFolderLink = computed(() => preview.value !== null && preview.value.target.type !== 'song' && !preview.value.folderLinked);

    async function scan(path: string): Promise<void> {
        const current = request.value;
        if (current === null) {
            return;
        }
        run += 1;
        const mine = run;
        phase.value = 'scanning';
        failure.value = null;
        try {
            const found = await api.get('preview-clip-import', { target: current.target, folder: path });
            if (mine !== run) {
                return;
            }
            preview.value = found;
            choice.value = initialChoice(found.rows);
            phase.value = 'preview';
        } catch (error) {
            if (mine === run) {
                failure.value = error instanceof Error && error.message !== '' ? error.message : t('common.unexpected');
                phase.value = 'failed';
            }
        }
    }

    async function chooseFolder(): Promise<void> {
        try {
            const picked = await api.act('choose-paths', { purpose: 'footage-folder' });
            const path = picked.paths[0];
            if (picked.canceled || path === undefined) {
                return;
            }
            folder.value = path;
            await scan(path);
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
        }
    }

    async function start(): Promise<void> {
        const current = request.value;
        run += 1;
        phase.value = 'choose';
        preview.value = null;
        report.value = null;
        failure.value = null;
        reportUndo.value = null;
        linkFolder.value = true;
        folder.value = current?.folder ?? null;
        if (current === null) {
            return;
        }
        if (folder.value === null) {
            await chooseFolder();
        } else {
            await scan(folder.value);
        }
    }

    function importUndo(done: ClipImportReportView, sender: typeof request.value) {
        const undone = ref(false);
        async function run(): Promise<void> {
            const command = undoImport(done);
            if (command === null || undone.value) {
                return;
            }
            undone.value = true;
            try {
                await actions.run(command);
                if (request.value === sender) {
                    dialogs.state.importing = null;
                }
                toast.success(t('footage.import.undone'));
            } catch (error) {
                undone.value = false;
                toast.failure(error, t('common.unexpected'));
            }
        }
        return { undone, run };
    }

    async function undo(): Promise<void> {
        await reportUndo.value?.run();
    }

    async function submit(): Promise<void> {
        const current = request.value;
        const path = preview.value?.folder ?? null;
        if (current === null || path === null || files.value.length === 0 || phase.value !== 'preview') {
            return;
        }
        phase.value = 'importing';
        try {
            const done = await api.change('import-clips', {
                target: current.target,
                folder: path,
                files: files.value,
                linkFolder: offerFolderLink.value && linkFolder.value,
            });
            const reverse = importUndo(done, current);
            rememberFreshLinks(done.linkIds);
            if (request.value === current) {
                report.value = done;
                reportUndo.value = reverse;
                phase.value = 'report';
            }
            toast.success(
                t('footage.import.toast', { n: done.imported }, done.imported),
                undoImport(done) === null ? null : { label: t('common.undo'), run: reverse.run },
            );
        } catch (error) {
            toast.failure(error, t('common.unexpected'));
            if (request.value === current) {
                phase.value = 'preview';
            }
        }
    }

    return {
        request,
        phase,
        folder,
        preview,
        choice,
        linkFolder,
        report,
        failure,
        fresh,
        known,
        files,
        offerFolderLink,
        undone,
        start,
        chooseFolder,
        submit,
        undo,
    };
}
