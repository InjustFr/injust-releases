import { computed, ref } from 'vue';

export const RAIL_QUERY = '(max-width: 63.99rem)';

const narrow = ref(false);
const hidden = ref(false);
let watching = false;

function watchWidth(): void {
    if (watching || typeof window === 'undefined') {
        return;
    }
    watching = true;
    const query = window.matchMedia(RAIL_QUERY);
    narrow.value = query.matches;
    query.addEventListener('change', (event) => {
        narrow.value = event.matches;
    });
}

export function useRail() {
    watchWidth();
    return {
        rail: computed(() => narrow.value || hidden.value),
        narrow: computed(() => narrow.value),
        hidden: computed(() => hidden.value),
        toggle: () => {
            hidden.value = !hidden.value;
        },
    };
}
