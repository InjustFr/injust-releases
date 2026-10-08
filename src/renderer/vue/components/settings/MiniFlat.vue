<script setup lang="ts">
import { useId } from 'vue';

defineProps<{ appearance: 'system' | 'light' | 'dark' }>();

const clip = useId();
</script>

<template>
    <svg class="mini-flat" viewBox="0 0 96 48" aria-hidden="true">
        <defs>
            <clipPath :id="clip">
                <polygon points="96,0 96,48 0,48" />
            </clipPath>
        </defs>
        <g v-if="appearance !== 'dark'">
            <rect width="96" height="48" fill="var(--booth-grey)" />
            <rect x="8" y="8" width="38" height="32" fill="#fcfcfa" />
            <rect x="12" y="13" width="22" height="2.5" fill="var(--sleeve-black)" />
            <rect x="12" y="19" width="16" height="2.5" fill="#5a5a56" />
            <rect x="12" y="25" width="19" height="2.5" fill="var(--sleeve-black)" />
            <rect x="46" y="8" width="4" height="32" fill="var(--sleeve-black)" />
            <rect x="50.5" y="8.5" width="37" height="31" fill="var(--proof-white)" stroke="#7d7d79" stroke-dasharray="2 1.5" />
        </g>
        <g v-if="appearance !== 'light'" :clip-path="appearance === 'system' ? `url(#${clip})` : undefined">
            <rect width="96" height="48" fill="var(--sleeve-black)" />
            <rect x="8" y="8" width="38" height="32" fill="#141414" />
            <rect x="12" y="13" width="22" height="2.5" fill="var(--proof-white)" />
            <rect x="12" y="19" width="16" height="2.5" fill="#9c9c97" />
            <rect x="12" y="25" width="19" height="2.5" fill="var(--proof-white)" />
            <rect x="46" y="8" width="4" height="32" fill="#262626" />
            <rect x="50.5" y="8.5" width="37" height="31" fill="#141414" stroke="#6a6a66" stroke-dasharray="2 1.5" />
        </g>
    </svg>
</template>

<style scoped>
.mini-flat {
    display: block;
    width: 6rem;
    height: 3rem;
}
</style>
