import { computed, shallowRef, type ComputedRef } from 'vue';
import type { SessionView } from '../../../contract/views';

const current = shallowRef<SessionView | null>(null);

export async function loadSession(): Promise<SessionView> {
    const envelope = await window.injust.invoke('show-session', {});
    if (!envelope.ok) {
        throw new Error(envelope.error.type);
    }
    current.value = envelope.data;
    return envelope.data;
}

export function currentSession(): SessionView | null {
    return current.value;
}

export function rememberSession(session: SessionView): void {
    current.value = session;
}

export function useSession(): ComputedRef<SessionView | null> {
    return computed(() => current.value);
}
