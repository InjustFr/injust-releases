import type { SessionView } from '../../../contract/views';

export async function showSession(): Promise<SessionView> {
    const envelope = await window.injust.invoke('show-session', {});
    if (!envelope.ok) {
        throw new Error(envelope.error.type);
    }
    return envelope.data;
}

export const pathForFile = (file: File): string => window.injust.pathForFile(file);
