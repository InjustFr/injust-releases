import { reactive } from 'vue';
import type { FileLinkView } from '../../../contract/views';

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
