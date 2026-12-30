import type { Ink } from '../../domain/songs/ink';
import type { InkSeen } from '../../domain/songs/inkIn';

export const INK_SEEN_KEY = 'injust.inkSeen.v1';
export interface InkStore {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

const isInk = (value: unknown): value is Ink =>
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { ink?: unknown }).ink === 'number' &&
    typeof (value as { final?: unknown }).final === 'boolean';

export function browserStore(): InkStore | null {
    try {
        return window.localStorage;
    } catch {
        return null;
    }
}

export function readInkSeen(store: InkStore | null): InkSeen | null {
    if (store === null) {
        return null;
    }
    try {
        const raw = store.getItem(INK_SEEN_KEY);
        if (raw === null) {
            return {};
        }
        const parsed: unknown = JSON.parse(raw);
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
            return {};
        }
        return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, Ink] => isInk(entry[1])));
    } catch {
        return null;
    }
}

export function writeInkSeen(store: InkStore | null, entries: readonly { id: string; ink: Ink }[]): boolean {
    if (store === null) {
        return false;
    }
    try {
        const seen = readInkSeen(store) ?? {};
        for (const entry of entries) {
            seen[entry.id] = { ink: entry.ink.ink, final: entry.ink.final };
        }
        store.setItem(INK_SEEN_KEY, JSON.stringify(seen));
        return true;
    } catch {
        return false;
    }
}
