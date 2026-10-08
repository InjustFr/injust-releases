import { ref, watch, type Ref } from 'vue';

export interface ImageSize {
    width: number;
    height: number;
}

const sizes = new Map<string, ImageSize>();

export function useImageSize(url: Ref<string | null>): Ref<ImageSize | null> {
    const size = ref<ImageSize | null>(null);
    watch(
        url,
        (current) => {
            size.value = current === null ? null : (sizes.get(current) ?? null);
            if (current === null || sizes.has(current)) {
                return;
            }
            const image = new Image();
            image.onload = () => {
                const measured = { width: image.naturalWidth, height: image.naturalHeight };
                sizes.set(current, measured);
                if (url.value === current) {
                    size.value = measured;
                }
            };
            image.src = current;
        },
        { immediate: true },
    );
    return size;
}

export function forgetImageSizes(): void {
    sizes.clear();
}
