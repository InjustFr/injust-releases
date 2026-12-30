import { nextTick, onBeforeUnmount, onMounted, reactive, ref, watch, type Ref } from 'vue';
import type { Ink } from '../../domain/songs/ink';
import {
    browserStore,
    INK_DURATION,
    inkChanges,
    inkTimeline,
    readInkSeen,
    writeInkSeen,
    type InkChange,
} from '../../infrastructure/songs/inkSeen';

export interface InkTrack {
    id: string;
    ink: Ink;
}

export interface InkState {
    ink: number;
    final: boolean;
    index: number | null;
    pressing: boolean;
    unpressed: boolean;
    minHeight: string | null;
}

type Phase = 'idle' | 'prime' | 'run';

const reducedMotion = (): boolean => {
    try {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
        return true;
    }
};

const rootFontSize = (): number => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

export function useInkIn(tracks: Ref<readonly InkTrack[]>, rowOf: (id: string) => HTMLElement | null) {
    const phase = ref<Phase>('idle');
    const stagger = ref(0);
    const shown = reactive(new Map<string, Ink>());
    const pressing = reactive(new Set<string>());
    const unpressed = reactive(new Set<string>());
    const locks = reactive(new Map<string, string>());
    const order = reactive(new Map<string, number>());
    let timers: ReturnType<typeof setTimeout>[] = [];
    let generation = 0;
    let mounted = false;

    function clearTimers(): void {
        timers.forEach((timer) => {
            clearTimeout(timer);
        });
        timers = [];
    }

    function settle(): void {
        generation += 1;
        clearTimers();
        shown.clear();
        pressing.clear();
        unpressed.clear();
        locks.clear();
        order.clear();
        phase.value = 'idle';
        writeInkSeen(browserStore(), tracks.value);
    }

    function show(changes: readonly InkChange[], side: 'from' | 'to'): void {
        for (const change of changes) {
            const value = side === 'from' ? change.from : change.to;
            shown.set(change.id, change.pressed && side === 'to' ? { ink: value.ink, final: false } : value);
        }
    }

    function heights(changes: readonly InkChange[]): Map<string, number> {
        return new Map(changes.map((change) => [change.id, rowOf(change.id)?.getBoundingClientRect().height ?? 0]));
    }

    async function start(): Promise<void> {
        if (!mounted) {
            return;
        }
        if (phase.value !== 'idle') {
            settle();
        }
        const current = [...tracks.value];
        const changes = inkChanges(current, readInkSeen(browserStore()));
        if (changes.length === 0 || reducedMotion()) {
            writeInkSeen(browserStore(), current);
            return;
        }
        const run = (generation += 1);
        const { stagger: gap, total } = inkTimeline(changes);
        stagger.value = gap;
        changes.forEach((change) => {
            order.set(change.id, change.index);
            if (change.pressed) {
                unpressed.add(change.id);
            }
        });
        phase.value = 'prime';
        show(changes, 'from');
        await nextTick();
        const before = heights(changes);
        show(changes, 'to');
        await nextTick();
        const after = heights(changes);
        if (run !== generation) {
            return;
        }
        const rem = rootFontSize();
        for (const change of changes) {
            const tallest = Math.max(before.get(change.id) ?? 0, after.get(change.id) ?? 0);
            if (tallest > 0) {
                locks.set(change.id, `${String(tallest / rem)}rem`);
            }
        }
        show(changes, 'from');
        await nextTick();
        changes.forEach((change) => rowOf(change.id)?.getBoundingClientRect());
        requestAnimationFrame(() => {
            if (run !== generation) {
                return;
            }
            phase.value = 'run';
            show(changes, 'to');
            for (const change of changes.filter((entry) => entry.pressed)) {
                timers.push(
                    setTimeout(
                        () => {
                            pressing.add(change.id);
                            unpressed.delete(change.id);
                            shown.set(change.id, change.to);
                        },
                        change.index * gap + INK_DURATION,
                    ),
                );
            }
            timers.push(setTimeout(settle, total));
        });
    }

    function state(id: string, own: Ink): InkState {
        const value = shown.get(id) ?? own;
        return {
            ink: value.ink,
            final: value.final,
            index: phase.value === 'run' ? (order.get(id) ?? null) : null,
            pressing: pressing.has(id),
            unpressed: unpressed.has(id),
            minHeight: locks.get(id) ?? null,
        };
    }

    function interrupt(): void {
        if (phase.value !== 'idle') {
            settle();
        }
    }

    const onVisibility = (): void => {
        if (document.visibilityState === 'hidden') {
            interrupt();
        }
    };

    watch(
        () => tracks.value.map((track) => `${track.id}:${String(track.ink.ink)}:${String(track.ink.final)}`).join('|'),
        () => {
            void start();
        },
    );

    onMounted(() => {
        mounted = true;
        document.addEventListener('visibilitychange', onVisibility);
        void start();
    });

    onBeforeUnmount(() => {
        mounted = false;
        document.removeEventListener('visibilitychange', onVisibility);
        interrupt();
    });

    return { phase, stagger, state, interrupt };
}
