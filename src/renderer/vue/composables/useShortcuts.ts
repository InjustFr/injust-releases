import { reactive } from 'vue';

const state = reactive({ open: false });

export function useShortcuts() {
    return {
        state,
        open: (): void => {
            state.open = true;
        },
    };
}
