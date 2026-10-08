import { onBeforeUnmount, ref, watch, type Ref } from 'vue';

const title = ref<string | null>(null);
const visible = ref(false);

export function useCompactTitle() {
    return { title, visible };
}

export function trackPageTitle(heading: Ref<HTMLElement | null>, text: Ref<string>): void {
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
        observer?.disconnect();
        title.value = null;
        visible.value = false;
    });
}
