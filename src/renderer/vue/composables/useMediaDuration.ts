import { ref, watch, type Ref } from 'vue';

const durations = new Map<string, number>();

export function useMediaDuration(url: Ref<string | null>): Ref<number | null> {
    const duration = ref<number | null>(null);
    watch(
        url,
        (current) => {
            duration.value = current === null ? null : (durations.get(current) ?? null);
            if (current === null || durations.has(current)) {
                return;
            }
            const audio = new Audio();
            audio.preload = 'metadata';
            audio.addEventListener(
                'loadedmetadata',
                () => {
                    if (Number.isFinite(audio.duration) && audio.duration > 0) {
                        const seconds = Math.round(audio.duration);
                        durations.set(current, seconds);
                        if (url.value === current) {
                            duration.value = seconds;
                        }
                    }
                    audio.removeAttribute('src');
                    audio.load();
                },
                { once: true },
            );
            audio.src = current;
        },
        { immediate: true },
    );
    return duration;
}
