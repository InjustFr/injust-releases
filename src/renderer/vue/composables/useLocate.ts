import { reactive } from 'vue';
import type { FileLinkView } from '../../../contract/views';

interface LocateState {
    link: FileLinkView | null;
    visible: FileLinkView[];
}

const state = reactive<LocateState>({ link: null, visible: [] });

export function useLocate() {
    return {
        state,
        open: (link: FileLinkView, visible: readonly FileLinkView[] = []): void => {
            state.link = link;
            state.visible = visible.filter((candidate) => candidate.missing && candidate.id !== link.id);
        },
        close: (): void => {
            state.link = null;
            state.visible = [];
        },
    };
}
