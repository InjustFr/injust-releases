import { reactive } from 'vue';

interface LinkSuggestionsState {
    open: boolean;
    rootId: string | null;
    opened: number;
}

const state = reactive<LinkSuggestionsState>({ open: false, rootId: null, opened: 0 });

export function useLinkSuggestions() {
    return {
        state,
        open: (rootId: string): void => {
            state.rootId = rootId;
            state.opened += 1;
            state.open = true;
        },
    };
}
