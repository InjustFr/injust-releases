import { reactive } from 'vue';

export interface ConfirmRequest {
    title: string;
    body: string | null;
    action: string;
    danger: boolean;
}

interface ConfirmState {
    open: boolean;
    request: ConfirmRequest | null;
    resolve: ((confirmed: boolean) => void) | null;
}

const state = reactive<ConfirmState>({ open: false, request: null, resolve: null });

function settle(confirmed: boolean): void {
    const resolve = state.resolve;
    state.resolve = null;
    state.open = false;
    resolve?.(confirmed);
}

export function useConfirm() {
    return {
        state,
        settle,
        ask: (request: ConfirmRequest): Promise<boolean> => {
            settle(false);
            return new Promise<boolean>((resolve) => {
                state.request = request;
                state.resolve = resolve;
                state.open = true;
            });
        },
    };
}
