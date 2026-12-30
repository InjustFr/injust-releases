import type { Ink } from './ink';

export const UNSEEN: Ink = { ink: 0, final: false };

export type InkSeen = Record<string, Ink>;

export interface InkChange {
    id: string;
    from: Ink;
    to: Ink;
    index: number;
    pressed: boolean;
}

const same = (a: Ink, b: Ink): boolean => Math.abs(a.ink - b.ink) < 0.0005 && a.final === b.final;

export function inkChanges(tracks: readonly { id: string; ink: Ink }[], seen: InkSeen | null): InkChange[] {
    if (seen === null) {
        return [];
    }
    const changes: InkChange[] = [];
    for (const track of tracks) {
        const from = seen[track.id] ?? UNSEEN;
        if (!same(from, track.ink)) {
            changes.push({ id: track.id, from, to: track.ink, index: changes.length, pressed: track.ink.final && !from.final });
        }
    }
    return changes;
}

export const INK_DURATION = 720;
export const PRESS_DURATION = 160;
const STAGGER = 80;
const STAGGER_TOTAL = 600;

export function inkStagger(changed: number): number {
    return changed <= 1 ? 0 : Math.min(STAGGER, STAGGER_TOTAL / (changed - 1));
}

export function inkTimeline(changes: readonly InkChange[]): { stagger: number; total: number } {
    const stagger = inkStagger(changes.length);
    const last = Math.max(0, changes.length - 1) * stagger;
    const pressed = changes.some((change) => change.pressed);
    return { stagger, total: changes.length === 0 ? 0 : last + INK_DURATION + (pressed ? PRESS_DURATION : 0) };
}
