import { onBeforeUnmount, ref, watch, type Ref } from 'vue';

export interface TitleInk {
    readonly ink: number;
    readonly final: boolean;
}

const title = ref<string | null>(null);
const ink = ref<TitleInk | null>(null);
const visible = ref(false);

export function useCompactTitle() {
    return { title, ink, visible };
}

export function trackPageTitle(heading: Ref<HTMLElement | null>, text: Ref<string>, inked: Ref<TitleInk | null>): void {
    const stopInk = watch(
        inked,
        (value) => {
            ink.value = value;
        },
        { immediate: true },
    );

    let observer: IntersectionObserver | null = null;

    const stop = watch(
        [heading, text],
        ([element, value]) => {
            observer?.disconnect();
            title.value = value;
            visible.value = false;
            if (element === null || typeof IntersectionObserver === 'undefined') {
                return;
            }
            observer = new IntersectionObserver(
                (entries) => {
                    const entry = entries[0];
                    visible.value = entry !== undefined && !entry.isIntersecting && entry.boundingClientRect.top < 0;
                },
                { root: document.getElementById('main'), threshold: 0 },
            );
            observer.observe(element);
        },
        { immediate: true },
    );

    onBeforeUnmount(() => {
        stop();
        stopInk();
        observer?.disconnect();
        title.value = null;
        ink.value = null;
        visible.value = false;
    });
}
