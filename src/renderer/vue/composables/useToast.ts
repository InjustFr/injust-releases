import { reactive } from 'vue';

export type ToastType = 'success' | 'error' | 'info';

export interface Toast {
    id: number;
    type: ToastType;
    message: string;
    duration: number;
}

const DURATION: Record<ToastType, number> = { success: 3500, error: 7000, info: 4000 };

const state = reactive<{ toasts: Toast[] }>({ toasts: [] });
let nextId = 1;

function push(type: ToastType, message: string): void {
    state.toasts.push({ id: nextId, type, message, duration: DURATION[type] });
    nextId += 1;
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
        success: (message: string) => {
            push('success', message);
        },
        error: (message: string) => {
            push('error', message);
        },
        info: (message: string) => {
            push('info', message);
        },
        attempt,
        dismiss,
    };
}
