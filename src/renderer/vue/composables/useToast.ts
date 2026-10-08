import { reactive } from 'vue';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastAction {
    label: string;
    run: () => void | Promise<void>;
}

export interface Toast {
    id: number;
    type: ToastType;
    message: string;
    duration: number;
    action: ToastAction | null;
}

const DURATION: Record<ToastType, number> = { success: 3500, error: 7000, info: 4000 };
const MAX_TOASTS = 3;

const state = reactive<{ toasts: Toast[] }>({ toasts: [] });
let nextId = 1;

function push(type: ToastType, message: string, action: ToastAction | null = null): void {
    state.toasts.push({ id: nextId, type, message, duration: DURATION[type], action });
    nextId += 1;
    while (state.toasts.length > MAX_TOASTS) {
        state.toasts.shift();
    }
}

function dismiss(id: number): void {
    const index = state.toasts.findIndex((toast) => toast.id === id);
    if (index !== -1) {
        state.toasts.splice(index, 1);
    }
}

async function attempt(action: () => Promise<unknown>, successMessage: string | null = null): Promise<boolean> {
    try {
        await action();
        if (successMessage !== null) {
            push('success', successMessage);
        }
        return true;
    } catch (error) {
        push('error', error instanceof Error ? error.message : String(error));
        return false;
    }
}

export function useToast() {
    return {
        toasts: state.toasts,
        success: (message: string, action: ToastAction | null = null) => {
            push('success', message, action);
        },
        error: (message: string, action: ToastAction | null = null) => {
            push('error', message, action);
        },
        info: (message: string, action: ToastAction | null = null) => {
            push('info', message, action);
        },
        failure: (error: unknown, fallback: string) => {
            push('error', error instanceof Error && error.message !== '' ? error.message : fallback);
        },
        attempt,
        dismiss,
    };
}
