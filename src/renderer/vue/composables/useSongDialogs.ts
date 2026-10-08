import { reactive } from 'vue';

const state = reactive<{ adding: boolean }>({ adding: false });

export function useSongDialogs() {
    return {
        state,
        add: (): void => {
            state.adding = true;
        },
    };
}
