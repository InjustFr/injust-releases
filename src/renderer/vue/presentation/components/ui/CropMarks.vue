<script setup lang="ts">
type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

withDefaults(defineProps<{ small?: boolean; corners?: readonly Corner[] }>(), {
    small: false,
    corners: () => ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
});
</script>

<template>
    <span :class="['crop-marks', { 'crop-marks--small': small }]" aria-hidden="true">
        <svg v-for="corner in corners" :key="corner" :class="['crop-marks__corner', `crop-marks__corner--${corner}`]" viewBox="0 0 22 22">
            <line x1="0" y1="22" x2="10" y2="22" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" />
            <line x1="22" y1="0" x2="22" y2="10" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" />
        </svg>
    </span>
</template>

<style scoped>
.crop-marks {
    --crop-box: 1.375rem;

    position: absolute;
    inset: 0;
    color: var(--color-ink);
    pointer-events: none;
}

.crop-marks--small {
    --crop-box: 0.75rem;
}

.crop-marks__corner {
    position: absolute;
    width: var(--crop-box);
    height: var(--crop-box);
    overflow: visible;
}

.crop-marks__corner--top-left {
    top: calc(-1 * var(--crop-box));
    left: calc(-1 * var(--crop-box));
}

.crop-marks__corner--top-right {
    top: calc(-1 * var(--crop-box));
    right: calc(-1 * var(--crop-box));
    transform: scaleX(-1);
}

.crop-marks__corner--bottom-left {
    bottom: calc(-1 * var(--crop-box));
    left: calc(-1 * var(--crop-box));
    transform: scaleY(-1);
}

.crop-marks__corner--bottom-right {
    right: calc(-1 * var(--crop-box));
    bottom: calc(-1 * var(--crop-box));
    transform: scale(-1, -1);
}
</style>
