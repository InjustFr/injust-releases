import { computed, ref, type Ref } from 'vue';
import { rovingTarget } from '../ui/roving';

const PAGE = 7;

export function useChartCursor(count: Ref<number>) {
    const picked = ref<number | null>(null);
    const active = computed(() => (picked.value === null || picked.value >= count.value ? count.value - 1 : picked.value));

    function pick(index: number | null): void {
        picked.value = index === null ? null : Math.max(0, Math.min(count.value - 1, index));
    }

    function onKeydown(event: KeyboardEvent): void {
        const step = event.key === 'PageUp' ? -PAGE : event.key === 'PageDown' ? PAGE : null;
        const next = step === null ? rovingTarget(event.key, active.value, count.value, 'horizontal') : active.value + step;
        if (next !== null) {
            event.preventDefault();
            pick(next);
        }
    }

    return { active, pick, onKeydown };
}
