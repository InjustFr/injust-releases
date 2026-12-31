import { reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { RequestOf } from '../../../contract/channels';
import type { FileLinkView } from '../../../contract/views';
import { useApi } from './useApi';
import { useSubmit, type Capture } from './useSubmit';
import { useToast } from './useToast';

export type LinkEditMode = 'rename' | 'version' | 'kind';

interface LinkEditorState {
    link: FileLinkView | null;
    mode: LinkEditMode;
}

const state = reactive<LinkEditorState>({ link: null, mode: 'rename' });

export function useLinkEditor() {
    return {
        state,
        open: (link: FileLinkView, mode: LinkEditMode): void => {
            state.mode = mode;
            state.link = link;
        },
        close: (): void => {
            state.link = null;
        },
    };
}

export function useSaveLink() {
    const api = useApi();
    const toast = useToast();
    const { t } = useI18n();
    const { submit } = useSubmit();
    const saving = ref(false);

    async function save(mode: LinkEditMode, change: RequestOf<'edit-file-link'>, capture: Capture): Promise<boolean> {
        saving.value = true;
        const saved = await submit(capture, async () => {
            await api.change('edit-file-link', change);
            state.link = null;
            if (mode === 'kind') {
                toast.success(t('files.kindChanged', { kind: t(`files.kind.${change.kind}`) }));
            } else if (mode === 'version') {
                toast.success(t('files.versionSet', { n: change.version ?? 0 }));
            } else {
                toast.success(t('files.renamed'));
            }
        });
        saving.value = false;
        return saved;
    }

    return { saving, save };
}
