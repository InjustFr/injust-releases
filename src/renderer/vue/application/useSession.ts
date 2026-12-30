import { computed, shallowRef, type ComputedRef } from 'vue';
import type { SessionView } from '../../../contract/views';
import { showSession } from '../infrastructure/bridge';

const current = shallowRef<SessionView | null>(null);

export async function loadSession(): Promise<SessionView> {
    const session = await showSession();
    current.value = session;
    return session;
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
