import { computed, ref } from 'vue';
import { NO_SELECTION, selectAll, selectedIn, selectKey, type Selection } from '../../domain/ui/selection';

export function useSelection(order: () => readonly string[]) {
    const selection = ref<Selection>(NO_SELECTION);
    let pending = false;

    const keys = computed(() => selectedIn(selection.value, order()));

    return {
        keys,
        has: (key: string): boolean => selection.value.keys.has(key),
        set: (key: string, on: boolean, range = pending): void => {
            selection.value = selectKey(selection.value, order(), key, on, range);
            pending = false;
        },
        all: (): void => {
            selection.value = selectAll(order());
        },
        clear: (): void => {
            selection.value = NO_SELECTION;
        },
        replace: (next: readonly string[]): void => {
            selection.value = { keys: new Set(next), anchor: null };
        },
        capture: (event: MouseEvent): void => {
            pending = event.shiftKey;
        },
    };
}
